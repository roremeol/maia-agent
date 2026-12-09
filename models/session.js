import { parseCookie, stringifySetCookie } from "cookie";
import crypto from "node:crypto";

import { UnauthorizedError } from "infra/errors.js";
import database from "infra/database.js";
import cacheControl from "models/cache-control.js";
import validator from "models/validator.js";

const SESSION_EXPIRATION_IN_SECONDS = 60 * 60 * 24 * 30; // 30 days

async function create(userId) {
  const sessionToken = crypto.randomBytes(48).toString("hex");
  const expiresAt = new Date(Date.now() + 1000 * SESSION_EXPIRATION_IN_SECONDS);

  const query = {
    text: `INSERT INTO sessions (token, user_id, expires_at)
               VALUES($1, $2, $3) RETURNING *;`,
    values: [sessionToken, userId, expiresAt],
  };

  const results = await database.query(query);
  return results.rows[0];
}

function shouldSecureSessionCookie(environment) {
  return (
    environment.NODE_ENV === "production" ||
    Boolean(environment.VERCEL_ENV || environment.NEXT_PUBLIC_VERCEL_ENV) ||
    Boolean(environment.APP_DOMAIN && environment.APP_DOMAIN !== "localhost")
  );
}

function readSessionTokenFromRequest(request) {
  const cookieHeader =
    request?.headers?.get?.("cookie") ?? request?.headers?.cookie;
  return (
    request?.cookies?.get?.("session_id")?.value ??
    request?.cookies?.session_id ??
    parseCookie(cookieHeader || "").session_id
  );
}

function setSessionIdCookieInResponse(
  sessionToken,
  response,
  environment = process.env,
) {
  cacheControl.noCache(response);
  const sessionCookie = stringifySetCookie({
    name: "session_id",
    value: sessionToken,
    httpOnly: true,
    secure: shouldSecureSessionCookie(environment),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_EXPIRATION_IN_SECONDS,
  });
  response.headers.set("Set-Cookie", sessionCookie);
}

async function expireById(id) {
  const query = {
    text: `
      UPDATE
        sessions
      SET
        expires_at = created_at - interval '1 day',
        updated_at = now()
      WHERE
        id = $1
      RETURNING
        *
      ;`,
    values: [id],
  };

  const results = await database.query(query);
  return results.rows[0];
}

async function expireAllFromUserId(userId, options = {}) {
  const query = {
    text: `
      UPDATE
        sessions
      SET
        expires_at = created_at - interval '1 day',
        updated_at = now()
      WHERE
        user_id = $1
        AND expires_at >= now()
      RETURNING
        *
      ;`,
    values: [userId],
  };

  const results = await database.query(query, options);
  return results;
}

function clearSessionIdCookie(response, environment = process.env) {
  cacheControl.noCache(response);
  response.headers.set(
    "Set-Cookie",
    stringifySetCookie({
      name: "session_id",
      value: "invalid",
      httpOnly: true,
      secure: shouldSecureSessionCookie(environment),
      sameSite: "lax",
      path: "/",
      maxAge: -1,
    }),
  );
}

async function findOneById(sessionId) {
  const query = {
    text: `SELECT * FROM sessions WHERE id = $1;`,
    values: [sessionId],
  };

  const results = await database.query(query);
  return results.rows[0];
}

async function findOneValidByToken(sessionToken) {
  validator(
    {
      session_id: sessionToken,
    },
    {
      session_id: "required",
    },
  );

  const query = {
    text: `SELECT * FROM sessions WHERE token = $1 AND expires_at > now();`,
    values: [sessionToken],
  };

  const results = await database.query(query);
  return results.rows[0];
}

async function findOneValidFromRequest(request, response) {
  const sessionToken = readSessionTokenFromRequest(request);

  if (!sessionToken) {
    throw new UnauthorizedError({
      message: `Usuário não possui sessão ativa.`,
      action: `Verifique se este usuário está logado.`,
    });
  }

  if (
    typeof sessionToken !== "string" ||
    !/^[0-9a-f]{96}$/.test(sessionToken)
  ) {
    clearSessionIdCookie(response);
    throw new UnauthorizedError({
      message: "Usuário não possui sessão ativa.",
      action: "Verifique se este usuário está logado.",
    });
  }

  const sessionObject = await findOneValidByToken(sessionToken);

  if (!sessionObject) {
    clearSessionIdCookie(response);

    throw new UnauthorizedError({
      message: `Usuário não possui sessão ativa.`,
      action: `Verifique se este usuário está logado.`,
    });
  }

  return sessionObject;
}

async function renew(sessionId, response) {
  const sessionObjectRenewed = await renewObjectInDatabase(sessionId);
  setSessionIdCookieInResponse(sessionObjectRenewed.token, response);
  return sessionObjectRenewed;

  async function renewObjectInDatabase(sessionId) {
    const expiresAt = new Date(
      Date.now() + 1000 * SESSION_EXPIRATION_IN_SECONDS,
    );

    const query = {
      text: `UPDATE sessions SET
              expires_at = $2,
              updated_at = now()
            WHERE id = $1
            RETURNING *;`,
      values: [sessionId, expiresAt],
    };

    const results = await database.query(query);
    return results.rows[0];
  }
}

export default Object.freeze({
  create,
  setSessionIdCookieInResponse,
  expireById,
  expireAllFromUserId,
  clearSessionIdCookie,
  findOneById,
  findOneValidFromRequest,
  readSessionTokenFromRequest,
  renew,
});
