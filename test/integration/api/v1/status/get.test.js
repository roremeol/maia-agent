import orchestrator from "test/orchestrator.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
});

describe("GET to /api/v1/status", () => {
  describe("Anonymous user", () => {
    test("Retrieving current system status", async () => {
      const response = await fetch(
        `${orchestrator.WEBSERVER_URL}/api/v1/status`,
      );
      expect(response.status).toBe(200);

      const responseBody = await response.json();

      expect(response.status).toBe(200);
      expect(responseBody).toMatchObject({
        status: "ok",
        database: {
          status: "up",
          max_connections: 100,
          pool: {
            total_connections: 1,
            active_connections: 0,
            waiting_requests: 0,
          },
        },
      });
      const { open_connections: openConnections, queries } =
        responseBody.database;
      expect(openConnections).toBeGreaterThanOrEqual(1);
      expect(openConnections).toBeLessThanOrEqual(100);
      expect(queries.sample_size).toBeGreaterThanOrEqual(0);
      expect(queries.average_duration_ms === null).toBe(
        queries.sample_size === 0,
      );
      expect(
        queries.average_duration_ms === null ||
          typeof queries.average_duration_ms === "number",
      ).toBe(true);
      expect(queries.average_duration_ms ?? 0).toBeGreaterThanOrEqual(0);
    });
  });
});
