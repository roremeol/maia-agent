import { readServiceStatus } from "../../infra/status.js";

class FakeStatusDatabase {
  queries = [];
  failure;
  result = { rows: [{ open_connections: 12, max_connections: 100 }] };
  poolSnapshot = { max: 5, total: 4, idle: 1, waiting: 2 };
  querySnapshot = {
    average_duration_ms: 12.5,
    sample_size: 4,
    failed_queries: 1,
    window_size: 100,
  };
  async query(sql) {
    this.queries.push(sql);
    if (this.failure) throw this.failure;
    return this.result;
  }
  poolStats = () => this.poolSnapshot;
  queryStats = () => this.querySnapshot;
}

test("healthy status shows server and pool connection pressure", async () => {
  const database = new FakeStatusDatabase();
  const checkedAt = new Date("2026-10-06T12:00:00.000Z");
  const result = await readServiceStatus({
    query: (sql) => database.query(sql),
    poolStats: database.poolStats,
    queryStats: database.queryStats,
    now: () => checkedAt,
  });

  expect(database.queries).toHaveLength(1);
  expect(database.queries[0]).toMatch(/pg_stat_activity/);
  expect(database.queries[0]).toMatch(/current_setting\('max_connections'\)/);
  expect(result).toEqual({
    statusCode: 200,
    body: {
      status: "ok",
      database: {
        status: "up",
        open_connections: 12,
        max_connections: 100,
        pool: {
          total_connections: 4,
          active_connections: 3,
          idle_connections: 1,
          waiting_requests: 2,
          max_connections: 5,
        },
        queries: database.querySnapshot,
      },
      checked_at: checkedAt.toISOString(),
    },
  });
});

test("database failure returns unavailable without exposing the cause", async () => {
  const database = new FakeStatusDatabase();
  database.failure = new Error("password=secret host=private-db");
  const result = await readServiceStatus({
    query: (sql) => database.query(sql),
    poolStats: database.poolStats,
    queryStats: database.queryStats,
    now: () => new Date("2026-10-06T12:00:00.000Z"),
  });

  expect(result.statusCode).toBe(503);
  expect(result.body).toEqual({
    status: "unavailable",
    database: {
      status: "down",
      pool: {
        total_connections: 4,
        active_connections: 3,
        idle_connections: 1,
        waiting_requests: 2,
        max_connections: 5,
      },
      queries: database.querySnapshot,
    },
    checked_at: "2026-10-06T12:00:00.000Z",
  });
  expect(JSON.stringify(result.body)).not.toMatch(/secret|private-db/);
});

test("invalid connection counts fail the readiness check", async () => {
  const database = new FakeStatusDatabase();
  database.result = {
    rows: [{ open_connections: "12", max_connections: 100 }],
  };
  database.poolSnapshot = null;
  const result = await readServiceStatus({
    query: (sql) => database.query(sql),
    poolStats: database.poolStats,
    queryStats: database.queryStats,
    now: () => new Date("2026-10-06T12:00:00.000Z"),
  });
  expect(result.statusCode).toBe(503);
  expect(result.body.database.pool).toBeNull();
  expect(result.body.database.open_connections).toBeUndefined();
});
