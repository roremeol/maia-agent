import { EventEmitter } from "node:events";
import {
  createEmailService,
  createResendTransport,
  createSmtpTransport,
} from "../../infra/email.js";
import { ServiceError } from "../../infra/errors.js";

class FakeLogCollector {
  events = [];
  record = (event) => this.events.push(event);
}

class FakeAbortableTransport {
  kind = "resend";
  messages = [];
  active = 0;
  sendMail(message, signal) {
    this.messages.push(message);
    this.active++;
    return new Promise((_, reject) => {
      signal.addEventListener(
        "abort",
        () => {
          this.active--;
          reject(signal.reason);
        },
        { once: true },
      );
    });
  }
}

class FakeSequentialTransport {
  kind = "smtp";
  messages = [];
  failOn;
  constructor(failOn) {
    this.failOn = failOn;
  }
  async sendMail(message) {
    this.messages.push(message);
    if (message === this.failOn) throw new Error("SMTP result uncertain");
  }
}

class FakeRejectedTransport {
  kind = "resend";
  messages = [];
  async sendMail(message) {
    this.messages.push(message);
    const failure = new Error("Provider rejected request");
    failure.safeToRetry = true;
    throw failure;
  }
}

class FakeSmtpSocket extends EventEmitter {
  destroyed = false;
  constructor() {
    super();
    queueMicrotask(() => this.emit("connect"));
  }
  destroy(error) {
    this.destroyed = true;
    this.emit("error", error);
  }
}

class FakeSmtpRuntime {
  socket = new FakeSmtpSocket();
  closed = false;
  openNetSocket = () => this.socket;
  createTransport = (config) => ({
    sendMail: () =>
      new Promise((_, reject) => {
        config.getSocket(
          { host: "smtp.example.com", port: 587, secure: false },
          (error, result) => {
            if (error) return reject(error);
            result.connection.once("error", reject);
          },
        );
      }),
    close: () => {
      this.closed = true;
    },
  });
}

class FakeResendClient {
  static response = { data: { data: [{ id: "sent-id" }] }, error: null };
  static payload;
  static options;
  batch = {
    send: async (payload, options) => {
      FakeResendClient.payload = payload;
      FakeResendClient.options = options;
      return FakeResendClient.response;
    },
  };
}

test("timeout aborts the original request and does not start a fallback", async () => {
  const first = new FakeAbortableTransport();
  const fallback = new FakeSequentialTransport();
  const logs = new FakeLogCollector();
  const email = createEmailService({
    transporters: [first, fallback],
    timeoutMs: 5,
    logFailure: logs.record,
  });
  const message = { to: "person@example.com", subject: "Hello" };

  await expect(email.send(message)).rejects.toBeInstanceOf(ServiceError);
  expect(first.messages).toEqual([message]);
  expect(first.active).toBe(0);
  expect(fallback.messages).toEqual([]);
  expect(logs.events).toEqual([{ event: "email_send_failed" }]);
});

test("a failed later item never resends an earlier batch item", async () => {
  const first = { subject: "first" };
  const second = { subject: "second" };
  const third = { subject: "third" };
  const transport = new FakeSequentialTransport(second);
  const logs = new FakeLogCollector();
  const email = createEmailService({
    transporters: [transport],
    timeoutMs: 50,
    logFailure: logs.record,
  });

  await expect(email.send([first, second, third])).rejects.toBeInstanceOf(
    ServiceError,
  );
  expect(transport.messages).toEqual([first, second]);
});

test("confirmed provider rejection can use the next transport for that item", async () => {
  const first = { subject: "first" };
  const rejected = new FakeRejectedTransport();
  const fallback = new FakeSequentialTransport();
  const email = createEmailService({
    transporters: [rejected, fallback],
    timeoutMs: 50,
  });

  await email.send(first);
  expect(rejected.messages).toEqual([first]);
  expect(fallback.messages).toEqual([first]);
});

test("SMTP timeout destroys the original socket", async () => {
  const runtime = new FakeSmtpRuntime();
  const logs = new FakeLogCollector();
  const smtp = createSmtpTransport(
    { host: "smtp.example.com", port: 587, secure: false },
    runtime,
  );
  const email = createEmailService({
    transporters: [smtp],
    timeoutMs: 20,
    logFailure: logs.record,
  });
  await expect(
    email.send({ from: "a@example.com", to: "b@example.com", text: "Hello" }),
  ).rejects.toBeInstanceOf(ServiceError);
  expect(runtime.socket.destroyed).toBe(true);
  expect(runtime.closed).toBe(true);
});

test("Resend sends one item with the original cancellation signal", async () => {
  FakeResendClient.response = {
    data: { data: [{ id: "sent-id" }] },
    error: null,
  };
  const transport = createResendTransport("test-key", FakeResendClient);
  const controller = new AbortController();
  const message = { subject: "one" };

  await transport.sendMail(message, controller.signal);
  expect(FakeResendClient.payload).toEqual([message]);
  expect(FakeResendClient.options.signal).toBe(controller.signal);
});

test("Resend network errors cannot trigger a duplicate fallback", async () => {
  FakeResendClient.response = {
    data: null,
    error: { name: "application_error" },
  };
  const transport = createResendTransport("test-key", FakeResendClient);
  const controller = new AbortController();

  await expect(
    transport.sendMail({ subject: "one" }, controller.signal),
  ).rejects.toMatchObject({
    safeToRetry: false,
  });
  FakeResendClient.response = { data: null, error: { statusCode: 400 } };
  await expect(
    transport.sendMail({ subject: "one" }, controller.signal),
  ).rejects.toMatchObject({
    safeToRetry: true,
  });
});
