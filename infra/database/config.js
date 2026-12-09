/** Fail without exposing connection secrets.
 * @param {string} name @param {string} expected @returns {never}
 */
function invalidDatabaseSetting(name, expected) {
  throw new Error(
    `${name}: invalid or missing value (redacted); expected ${expected}.`,
  );
}

/** Read one URL for the application and migrations; never fall back to another database.
 * @example readDatabaseConfig({DATABASE_URL: "postgresql://user:pass@localhost/app"})
 * @param {Record<string, string|undefined>} environment @returns {import('./types.js').DatabaseConfig}
 */
export function readDatabaseConfig(environment) {
  const url = readDatabaseUrl(environment.DATABASE_URL);
  const hosted =
    environment.NODE_ENV === "production" || environment.VERCEL === "1";
  const ssl = databaseTls(url, hosted);
  return {
    connectionString: url.toString(),
    ssl,
    min: 0,
    max: databaseInteger(environment, "DATABASE_POOL_MAX", hosted ? 2 : 5, 100),
    connectionTimeoutMillis: databaseInteger(
      environment,
      "DATABASE_CONNECT_TIMEOUT_MS",
      5000,
      60000,
    ),
    idleTimeoutMillis: databaseInteger(
      environment,
      "DATABASE_IDLE_TIMEOUT_MS",
      5000,
      300000,
    ),
    maxLifetimeSeconds: databaseInteger(
      environment,
      "DATABASE_MAX_LIFETIME_SECONDS",
      300,
      3600,
    ),
    statement_timeout: databaseInteger(
      environment,
      "DATABASE_STATEMENT_TIMEOUT_MS",
      15000,
      300000,
    ),
    lock_timeout: databaseInteger(
      environment,
      "DATABASE_LOCK_TIMEOUT_MS",
      5000,
      300000,
    ),
    idle_in_transaction_session_timeout: databaseInteger(
      environment,
      "DATABASE_TRANSACTION_IDLE_TIMEOUT_MS",
      15000,
      300000,
    ),
    query_timeout: databaseInteger(
      environment,
      "DATABASE_QUERY_TIMEOUT_MS",
      30000,
      600000,
    ),
  };
}

/** @param {string|undefined} input @returns {URL} */
function readDatabaseUrl(input) {
  let url;
  try {
    url = new URL(input || "");
  } catch {
    invalidDatabaseSetting(
      "DATABASE_URL",
      "postgresql://user:password@host:port/database",
    );
  }
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname ||
    !url.username ||
    url.pathname.length < 2 ||
    url.hash
  )
    invalidDatabaseSetting(
      "DATABASE_URL",
      "PostgreSQL URL with user, host and database, without fragment",
    );
  const keys = [...url.searchParams.keys()];
  if (
    keys.some((key) => key !== "sslmode") ||
    new Set(keys).size !== keys.length
  )
    invalidDatabaseSetting(
      "DATABASE_URL",
      "only the optional sslmode query parameter",
    );
  return url;
}

/** Explicit TLS cannot be overwritten by pg's connection-string parser.
 * @param {URL} url @param {boolean} hosted @returns {false|{rejectUnauthorized: true}}
 */
function databaseTls(url, hosted) {
  const mode =
    url.searchParams.get("sslmode") ?? (hosted ? "verify-full" : "disable");
  if (!["disable", "require", "verify-full"].includes(mode))
    invalidDatabaseSetting(
      "DATABASE_URL sslmode",
      "disable, require or verify-full",
    );
  if (hosted && mode === "disable")
    invalidDatabaseSetting(
      "DATABASE_URL sslmode",
      "verified TLS in production/Vercel",
    );
  url.searchParams.delete("sslmode");
  return mode === "disable" ? false : { rejectUnauthorized: true };
}

/** @param {Record<string, string|undefined>} environment @param {string} name @param {number} fallback @param {number} max @returns {number} */
function databaseInteger(environment, name, fallback, max) {
  const raw = environment[name];
  if (raw === undefined) return fallback;
  if (
    !/^[1-9]\d*$/.test(raw) ||
    !Number.isSafeInteger(Number(raw)) ||
    Number(raw) > max
  )
    invalidDatabaseSetting(name, `integer from 1 to ${max}`);
  return Number(raw);
}
