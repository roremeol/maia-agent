import rateLimit from "infra/rate-limit.js";

class FakeApiRequest {
  constructor(pathname) {
    this.method = "GET";
    this.nextUrl = { pathname };
    this.headers = {};
    this.socket = { remoteAddress: "127.0.0.1" };
  }
}

describe("rateLimit.check", () => {
  test("rejects protected API requests without Redis in production", async () => {
    const previousEnvironment = process.env.NODE_ENV;
    const previousUrl = process.env.UPSTASH_REDIS_REST_URL;
    const previousToken = process.env.UPSTASH_REDIS_REST_TOKEN;
    process.env.NODE_ENV = "production";
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;

    try {
      await expect(
        rateLimit.check(new FakeApiRequest("/api/v1/status")),
      ).rejects.toMatchObject({
        name: "ServiceError",
        statusCode: 503,
      });
    } finally {
      process.env.NODE_ENV = previousEnvironment;
      if (previousUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
      else process.env.UPSTASH_REDIS_REST_URL = previousUrl;
      if (previousToken === undefined)
        delete process.env.UPSTASH_REDIS_REST_TOKEN;
      else process.env.UPSTASH_REDIS_REST_TOKEN = previousToken;
    }
  });
});
