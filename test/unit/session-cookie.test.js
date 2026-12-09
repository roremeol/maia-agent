import { parseSetCookie } from "cookie";
import session from "models/session.js";

test("sets the session cookie with its expiration", () => {
  const response = { headers: new Headers() };

  session.setSessionIdCookieInResponse("token", response);

  expect(parseSetCookie(response.headers.get("Set-Cookie"))).toMatchObject({
    name: "session_id",
    value: "token",
    httpOnly: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    sameSite: "lax",
  });
});

test("clears the session cookie", () => {
  const response = { headers: new Headers() };

  session.clearSessionIdCookie(response);

  expect(parseSetCookie(response.headers.get("Set-Cookie"))).toMatchObject({
    name: "session_id",
    value: "invalid",
    httpOnly: true,
    path: "/",
    maxAge: -1,
    sameSite: "lax",
  });
});

test.each([
  [{ NODE_ENV: "development" }, false],
  [{ NODE_ENV: "production" }, true],
  [{ NODE_ENV: "development", VERCEL_ENV: "preview" }, true],
  [{ NODE_ENV: "development", APP_DOMAIN: "example.com" }, true],
  [{ NODE_ENV: "development", APP_DOMAIN: "localhost" }, false],
])(
  "sets Secure according to the deployment environment",
  (environment, secure) => {
    const response = { headers: new Headers() };
    session.setSessionIdCookieInResponse("token", response, environment);
    expect(
      parseSetCookie(response.headers.get("Set-Cookie")).secure || false,
    ).toBe(secure);
    session.clearSessionIdCookie(response, environment);
    expect(
      parseSetCookie(response.headers.get("Set-Cookie")).secure || false,
    ).toBe(secure);
  },
);

test("reads the session cookie from NextRequest and plain request headers", () => {
  const nextRequest = {
    cookies: { get: (name) => ({ value: `${name}-token` }) },
  };
  expect(session.readSessionTokenFromRequest(nextRequest)).toBe(
    "session_id-token",
  );
  expect(
    session.readSessionTokenFromRequest({
      headers: { cookie: "other=1; session_id=abc%3D123" },
    }),
  ).toBe("abc=123");
});
