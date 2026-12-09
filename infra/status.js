const connectionMetricsSql = `
  SELECT current_setting('max_connections')::int AS max_connections,
    (SELECT count(*)::int FROM pg_stat_activity
      WHERE backend_type = 'client backend') AS open_connections
`;

function readConnectionMetrics(result) {
  const row = result?.rows?.[0];
  const { open_connections: open, max_connections: max } = row || {};
  if (
    !Number.isSafeInteger(open) ||
    open < 0 ||
    !Number.isSafeInteger(max) ||
    max < 1
  ) {
    throw new Error(
      `Database connection counts open=${String(open)}, max=${String(max)}; expected nonnegative open and positive max integers.`,
    );
  }
  return { open_connections: open, max_connections: max };
}

function showPoolMetrics(snapshot) {
  if (!snapshot) return null;
  return {
    total_connections: snapshot.total,
    active_connections: snapshot.total - snapshot.idle,
    idle_connections: snapshot.idle,
    waiting_requests: snapshot.waiting,
    max_connections: snapshot.max,
  };
}

/** Check database availability and summarize connection pressure.
 * @example await readServiceStatus({ query: database.probe, poolStats: database.poolStats, queryStats: database.queryStats, now: () => new Date() })
 * @param {{query: (sql: string) => Promise<{rows: Record<string, unknown>[]}>, poolStats: () => {max: number, total: number, idle: number, waiting: number}|null, queryStats: () => import('./database/types.js').QueryMetricsSnapshot, now: () => Date}} dependencies
 */
export async function readServiceStatus({ query, poolStats, queryStats, now }) {
  let connections = null;
  try {
    connections = readConnectionMetrics(await query(connectionMetricsSql));
  } catch {
    // Keep driver errors and session details out of this public endpoint.
  }
  const available = connections !== null;
  return {
    statusCode: available ? 200 : 503,
    body: {
      status: available ? "ok" : "unavailable",
      database: {
        status: available ? "up" : "down",
        ...connections,
        pool: showPoolMetrics(poolStats()),
        queries: queryStats(),
      },
      checked_at: now().toISOString(),
    },
  };
}
