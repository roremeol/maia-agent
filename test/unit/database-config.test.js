import { readDatabaseConfig } from "../../infra/database/config.js";
const DATABASE_URL = "postgresql://user:secret@localhost:5432/app";
test("DATABASE_URL is canonical and pg timeouts and pool size are finite", () => {
  const config = readDatabaseConfig({
    DATABASE_URL,
    POSTGRES_HOST: "ignored",
  });
  expect(config.connectionString).toBe(DATABASE_URL);
  expect(config.max).toBe(5);
  expect(config.min).toBe(0);
  expect(config.ssl).toBe(false);
  expect(config.connectionTimeoutMillis).toBe(5000);
  expect(config.statement_timeout).toBe(15000);
  expect(config.lock_timeout).toBe(5000);
  expect(config.idle_in_transaction_session_timeout).toBe(15000);
  expect(config.query_timeout).toBe(30000);
  expect(config.maxLifetimeSeconds).toBe(300);
});
for (const environment of [
  {
    NODE_ENV: "production",
  },
  {
    VERCEL: "1",
  },
])
  test(`hosted defaults verify TLS and limit pool: ${JSON.stringify(environment)}`, () => {
    const config = readDatabaseConfig({
      DATABASE_URL,
      ...environment,
    });
    expect(config.max).toBe(2);
    expect(config.ssl).toEqual({
      rejectUnauthorized: true,
    });
    expect(() =>
      readDatabaseConfig({
        DATABASE_URL: `${DATABASE_URL}?sslmode=disable`,
        ...environment,
      }),
    ).toThrow(/verified TLS/);
  });
for (const mode of ["require", "verify-full", "disable"])
  test(`sslmode ${mode} is translated without a conflicting driver URL option`, () => {
    const config = readDatabaseConfig({
      DATABASE_URL: `${DATABASE_URL}?sslmode=${mode}`,
    });
    expect(config.connectionString).toBe(DATABASE_URL);
    expect(config.ssl).toEqual(
      mode === "disable"
        ? false
        : {
            rejectUnauthorized: true,
          },
    );
  });
for (const url of [
  undefined,
  "",
  "secret-password",
  "https://user:secret@localhost/app",
  "postgresql://localhost/app",
  "postgresql://user@localhost/",
  `${DATABASE_URL}#secret`,
  `${DATABASE_URL}?sslmode=no-verify`,
  `${DATABASE_URL}?sslmode=disable&sslmode=require`,
  `${DATABASE_URL}?statement_timeout=0`,
  `${DATABASE_URL}?sslrootcert=secret`,
]) {
  test(`reject malformed or conflicting URL: case ${String(url).length}`, () => {
    let failure;
    try {
      readDatabaseConfig({ DATABASE_URL: url });
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(Error);
    expect(failure.message).toMatch(/DATABASE_URL/);
    expect(failure.message).not.toContain("secret");
  });
}
test("legacy variables alone never silently connect to a different database", () => {
  expect(() =>
    readDatabaseConfig({
      POSTGRES_HOST: "localhost",
      POSTGRES_USER: "user",
    }),
  ).toThrow(/DATABASE_URL/);
});
for (const [name, key, value] of [
  ["DATABASE_POOL_MAX", "max", 8],
  ["DATABASE_CONNECT_TIMEOUT_MS", "connectionTimeoutMillis", 1000],
  ["DATABASE_IDLE_TIMEOUT_MS", "idleTimeoutMillis", 1000],
  ["DATABASE_MAX_LIFETIME_SECONDS", "maxLifetimeSeconds", 60],
  ["DATABASE_STATEMENT_TIMEOUT_MS", "statement_timeout", 3000],
  ["DATABASE_LOCK_TIMEOUT_MS", "lock_timeout", 1000],
  [
    "DATABASE_TRANSACTION_IDLE_TIMEOUT_MS",
    "idle_in_transaction_session_timeout",
    5000,
  ],
  ["DATABASE_QUERY_TIMEOUT_MS", "query_timeout", 10000],
])
  test(`${name} accepts bounded integers and rejects disabled/unbounded values`, () => {
    expect(
      readDatabaseConfig({
        DATABASE_URL,
        [name]: String(value),
      })[key],
    ).toBe(value);
    for (const raw of [
      "0",
      "-1",
      "",
      "1.2",
      "1e3",
      "Infinity",
      "1000000000",
      "secret",
    ]) {
      expect(() =>
        readDatabaseConfig({
          DATABASE_URL,
          [name]: raw,
        }),
      ).toThrow(new RegExp(name));
    }
  });
