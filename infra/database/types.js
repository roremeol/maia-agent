/**
 * @typedef {string | {text: string, values?: readonly unknown[]}} SqlQuery
 * @typedef {{rows: Record<string, unknown>[], rowCount: number|null}} SqlResult
 * @typedef {{query: (query: SqlQuery) => Promise<SqlResult>}} QueryExecutor
 * @typedef {QueryExecutor & {release: (destroy?: boolean) => void, on: (event: string, listener: (error: Error) => void) => unknown, removeListener: (event: string, listener: (error: Error) => void) => unknown}} PoolClient
 * @typedef {QueryExecutor & {totalCount: number, idleCount: number, waitingCount: number, connect: () => Promise<PoolClient>, end: () => Promise<void>, on: (event: string, listener: (error: Error) => void) => unknown}} DatabasePool
 * @typedef {{connectionString: string, ssl: false|{rejectUnauthorized: true}, max: number, min: number, idleTimeoutMillis: number, connectionTimeoutMillis: number, maxLifetimeSeconds: number, statement_timeout: number, lock_timeout: number, idle_in_transaction_session_timeout: number, query_timeout: number}} DatabaseConfig
 * @typedef {{readConfig: () => DatabaseConfig, createPool: (config: DatabaseConfig) => DatabasePool, attachPool: (pool: DatabasePool) => void, reportPoolError: (error: Error) => void, now: () => number}} DatabaseDependencies
 * @typedef {{active: boolean, failure: unknown, destroy: boolean, pending: Set<Promise<SqlResult>>}} TransactionState
 * @typedef {{average_duration_ms: number|null, sample_size: number, failed_queries: number, window_size: number}} QueryMetricsSnapshot
 * @typedef {{now: () => number, record: (durationMs: number, failed: boolean) => void, snapshot: () => QueryMetricsSnapshot}} QueryMetrics
 */
export {};
