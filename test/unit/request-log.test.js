import {
  buildErrorLog,
  buildRequestLog,
  describeError,
  isLocalDevelopmentLogging,
} from "../../infra/request-log.js";

const requestId = "de305d54-75b4-431b-adb2-eb6b9e546014";

test("request log contains only allowlisted metadata", () => {
  const request = {
    method: "POST",
    url: "/customers?email=alice@example.com&token=secret-token",
    headers: { authorization: "Bearer secret-token", cookie: "session=secret" },
    body: { customer: { email: "alice@example.com", token: "secret-token" } },
    context: {
      requestId,
      user: { email: "alice@example.com", token: "secret-token" },
    },
  };

  const event = buildRequestLog(request);
  expect(event).toEqual({
    event: "http_request",
    method: "POST",
    request_id: requestId,
  });
  expect(JSON.stringify(event)).not.toMatch(
    /alice@example.com|secret-token|session=/,
  );
});

test("request log omits untrusted identifiers and methods", () => {
  expect(
    buildRequestLog({
      method: "GET secret",
      context: { requestId: "Bearer secret" },
    }),
  ).toEqual({ event: "http_request" });
  expect(buildRequestLog({})).toEqual({ event: "http_request" });
});

test("error log omits messages, causes and nested context without request context", () => {
  const failure = new Error("alice@example.com secret-token");
  failure.name = "ServiceError";
  failure.statusCode = 503;
  failure.cause = new Error("Bearer secret-token");

  expect(buildErrorLog(failure, { method: "GET" })).toEqual({
    event: "http_error",
    method: "GET",
    status_code: 503,
    error_name: "ServiceError",
  });
  expect(JSON.stringify(buildErrorLog(failure, undefined))).not.toMatch(
    /alice@example.com|secret-token/,
  );
});

test("error log bounds attacker-controlled status and name", () => {
  expect(
    buildErrorLog({ statusCode: "503", name: "alice@example.com" }, {}),
  ).toEqual({
    event: "http_error",
    status_code: 500,
    error_name: "UnknownError",
  });
  expect(
    buildErrorLog({ statusCode: 400, name: "secretTokenError" }, {}),
  ).toEqual({
    event: "http_error",
    status_code: 400,
    error_name: "UnknownError",
  });
});

test("local development log includes error chain and database diagnostics", () => {
  const databaseError = new Error("relation users does not exist");
  databaseError.code = "42P01";
  databaseError.hint = "Run migrations";
  const failure = new Error("Could not list users", { cause: databaseError });
  const event = buildErrorLog(
    failure,
    { method: "GET", url: "http://localhost:3000/api/v1/users?page=2" },
    { NODE_ENV: "development" },
  );
  expect(event.request_url).toBe("http://localhost:3000/api/v1/users?page=2");
  expect(event.error_details).toMatchObject({
    name: "Error",
    message: "Could not list users",
    cause: {
      message: "relation users does not exist",
      code: "42P01",
      hint: "Run migrations",
    },
  });
  expect(event.error_details.stack).toContain("Could not list users");
});

test("external logging modes never include local diagnostics", () => {
  const failure = new Error("secret database detail");
  const request = { url: "http://localhost/?token=secret" };
  for (const environment of [
    { NODE_ENV: "production" },
    { NODE_ENV: "development", AXIOM_DATASET: "logs" },
    { NODE_ENV: "development", VERCEL_ENV: "preview" },
  ]) {
    expect(isLocalDevelopmentLogging(environment)).toBe(false);
    expect(
      JSON.stringify(buildErrorLog(failure, request, environment)),
    ).not.toMatch(/secret|error_details|request_url/);
  }
});

test("error cause cycles are bounded", () => {
  const failure = new Error("recursive failure");
  failure.cause = failure;
  expect(describeError(failure).cause).toEqual({ circular_cause: true });
});
