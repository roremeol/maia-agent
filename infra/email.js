import nodemailer from "nodemailer";
import { Resend } from "resend";
import net from "node:net";
import tls from "node:tls";

import { ServiceError } from "infra/errors.js";
import logger from "infra/logger.js";
import webserver from "infra/webserver.js";

const timeoutInSeconds =
  Number.parseInt(process.env.EMAIL_ATTEMPT_TIMEOUT_IN_SECONDS, 10) || 40;
const timeoutMs = timeoutInSeconds * 1000;

/** Creates a cancelable Resend transport. Example: createResendTransport("re_key"). */
export function createResendTransport(apiKey, ResendClient = Resend) {
  const resend = new ResendClient(apiKey);
  return {
    kind: "resend",
    async sendMail(mail, signal) {
      const { error } = await resend.batch.send([mail], { signal });
      if (!error) return;
      if (signal.aborted) throw signal.reason;
      const rejection = new Error("Email provider rejected the message");
      rejection.safeToRetry =
        Number.isInteger(error.statusCode) &&
        error.statusCode >= 400 &&
        error.statusCode < 500;
      throw rejection;
    },
  };
}

function openSmtpSocket(options, runtime) {
  const secure = Boolean(options.secure);
  const address = { host: options.host, port: options.port };
  return secure
    ? (runtime.openTlsSocket || tls.connect)({
        ...address,
        servername: options.host,
        ...options.tls,
      })
    : (runtime.openNetSocket || net.connect)(address);
}

function createSmtpSocket(options, signal, done, runtime) {
  const secure = Boolean(options.secure);
  const socket = openSmtpSocket(options, runtime);
  const connectedEvent = secure ? "secureConnect" : "connect";
  const onError = (error) => {
    socket.off(connectedEvent, onConnect);
    done(error);
  };
  const onConnect = () => {
    socket.off("error", onError);
    done(null, { connection: socket, secured: secure });
  };
  socket.once(connectedEvent, onConnect);
  socket.once("error", onError);
  if (signal.aborted) socket.destroy(signal.reason);
  else
    signal.addEventListener("abort", () => socket.destroy(signal.reason), {
      once: true,
    });
}

/** Creates an abortable SMTP transport. Example: createSmtpTransport({ host: "localhost", port: 587, secure: false }). */
export function createSmtpTransport(config, runtime = {}) {
  return {
    kind: "smtp",
    async sendMail(mail, signal) {
      const smtp = (runtime.createTransport || nodemailer.createTransport)({
        ...config,
        connectionTimeout: timeoutMs,
        greetingTimeout: timeoutMs,
        socketTimeout: timeoutMs,
        getSocket: (options, done) =>
          createSmtpSocket(options, signal, done, runtime),
      });
      try {
        return await smtp.sendMail(mail);
      } finally {
        smtp.close();
      }
    },
  };
}

function configuredTransporters() {
  const transporters = [];
  let suffix = "";
  while (process.env[`EMAIL_USER${suffix}`]) {
    const user = process.env[`EMAIL_USER${suffix}`];
    const password = process.env[`EMAIL_PASSWORD${suffix}`];
    const config = {
      host: process.env[`EMAIL_SMTP_HOST${suffix}`],
      port: process.env[`EMAIL_SMTP_PORT${suffix}`],
      secure: webserver.isServerlessRuntime,
      auth: { user, pass: password },
    };
    transporters.push(
      user === "resend"
        ? createResendTransport(password)
        : createSmtpTransport(config),
    );
    suffix = String(transporters.length + 1);
  }
  return transporters;
}

async function tryToSendEmail(mail, transporter, deadlineMs) {
  const controller = new AbortController();
  const timer = setTimeout(
    () =>
      controller.abort(new Error(`Email attempt exceeded ${deadlineMs} ms`)),
    deadlineMs,
  );
  try {
    await transporter.sendMail(mail, controller.signal);
    if (controller.signal.aborted) throw controller.signal.reason;
  } finally {
    clearTimeout(timer);
  }
}

async function sendMessage(mail, transporters, deadlineMs) {
  if (transporters.length === 0)
    throw new Error("Email transport count 0; expected at least 1");
  for (const transporter of transporters) {
    try {
      await tryToSendEmail(mail, transporter, deadlineMs);
      return;
    } catch (error) {
      // A timeout or SMTP failure may have delivered the message already.
      if (transporter.kind !== "resend" || error.safeToRetry !== true)
        throw error;
      if (transporter === transporters.at(-1)) throw error;
    }
  }
}

/** Sends each message once before advancing in the batch. Example: createEmailService({ transporters, timeoutMs }).send(mail). */
export function createEmailService({
  transporters,
  timeoutMs: deadlineMs,
  logFailure = (event) => logger.error(event),
}) {
  return {
    async send(mailOptions) {
      const messages = Array.isArray(mailOptions) ? mailOptions : [mailOptions];
      try {
        for (const message of messages) {
          await sendMessage(message, transporters, deadlineMs);
        }
      } catch (error) {
        logFailure({ event: "email_send_failed" });
        throw new ServiceError({
          message: "Serviço de email indisponível no momento.",
          cause: error,
        });
      }
    },
  };
}

export default Object.freeze(
  createEmailService({ transporters: configuredTransporters(), timeoutMs }),
);
