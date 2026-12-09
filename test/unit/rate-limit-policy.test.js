import { resolveRateLimit } from "infra/rate-limit-policy.js";

describe("resolveRateLimit", () => {
  test("protects API routes without configuration", () => {
    expect(resolveRateLimit("GET", "/api/v1/status", "127.0.0.1")).toEqual({
      requests: 1000,
      window: "5 m",
      identifier: "127.0.0.1",
    });
    expect(resolveRateLimit("POST", "/api/v1/session", "127.0.0.1")).toEqual({
      requests: 50,
      window: "30 m",
      identifier: "127.0.0.1:POST:/api/v1/session",
    });
    expect(resolveRateLimit("GET", "/api/v2/items", "127.0.0.1")).toMatchObject(
      {
        requests: 1000,
      },
    );
  });

  test("does not allow an empty configured path list to disable API limits", () => {
    expect(
      resolveRateLimit(
        "GET",
        "/api/v1/status",
        "127.0.0.1",
        '{"rateLimitPaths":[]}',
      ),
    ).not.toBeNull();
  });

  test("supports extra paths and rejects invalid policies", () => {
    expect(
      resolveRateLimit(
        "GET",
        "/health",
        "127.0.0.1",
        '{"rateLimitPaths":["/health"]}',
      ),
    ).toMatchObject({ requests: 1000 });
    expect(() =>
      resolveRateLimit(
        "GET",
        "/api/v1/status",
        "127.0.0.1",
        '{"general":{"requests":0,"window":"5 m"}}',
      ),
    ).toThrow("expected positive requests");
    expect(resolveRateLimit("GET", "/public", "127.0.0.1")).toBeNull();
  });
});
