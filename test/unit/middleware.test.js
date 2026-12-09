import { middleware } from "middleware.public.js";
import logger from "infra/logger.js";
import rateLimit from "infra/rate-limit.js";

jest.mock("infra/logger.js", () => ({
  __esModule: true,
  default: { info: jest.fn(), error: jest.fn() },
}));
jest.mock("infra/rate-limit.js", () => ({
  __esModule: true,
  default: { check: jest.fn() },
}));

describe("middleware rate-limit failure", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("fails closed and logs only allowed fields when the limiter fails", async () => {
    const failure = new Error("token=secret@example.com");
    failure.credentials = { password: "secret" };
    rateLimit.check.mockRejectedValue(failure);

    const response = await middleware({
      method: "POST",
      nextUrl: new URL("http://localhost/api/v1/sessions"),
      headers: new Headers(),
    });

    expect(response.status).toBe(503);
    expect(logger.error).toHaveBeenCalledWith({
      event: "http_error",
      method: "POST",
      status_code: 500,
      error_name: "UnknownError",
    });
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain("secret");
    expect(JSON.stringify(await response.json())).not.toContain("secret");
  });

  test("responds with 429 when the limit is reached", async () => {
    rateLimit.check.mockResolvedValue({ success: false });
    const response = await middleware({
      method: "GET",
      nextUrl: new URL("http://localhost/api/v1/status"),
      headers: new Headers(),
    });
    expect(response.status).toBe(429);
  });
});
