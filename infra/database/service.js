import { executeDatabaseQuery } from "./queries.js";
import { runDatabaseTransaction } from "./transactions.js";
import { createQueryMetrics } from "./query-metrics.js";
import { withDatabaseClient } from "./clients.js";

/** Create a lazy pool boundary with injectable driver and hosting lifecycle.
 * @example const database = createDatabaseService(dependencies); await database.close();
 * @param {import('./types.js').DatabaseDependencies} dependencies
 */
export function createDatabaseService(dependencies) {
  const queryMetrics = createQueryMetrics(dependencies.now);
  /** @type {import('./types.js').DatabasePool|undefined} */
  let pool;
  /** @type {number|undefined} */
  let poolLimit;
  /** @type {Promise<void>|undefined} */
  let closing;
  const getPool = () => {
    if (closing)
      throw new Error(
        "Database pool is closed; expected an active database service.",
      );
    if (!pool) {
      const configuration = dependencies.readConfig();
      pool = initializeDatabasePool(dependencies, configuration);
      poolLimit = configuration.max;
    }
    return pool;
  };
  return Object.freeze({
    query: (/** @type {import('./types.js').SqlQuery} */ query) =>
      executeDatabaseQuery(getPool(), query, queryMetrics),
    probe: (/** @type {import('./types.js').SqlQuery} */ query) =>
      executeDatabaseQuery(getPool(), query),
    withClient: (
      /** @type {(client: import('./types.js').PoolClient) => Promise<unknown>} */ callback,
    ) => withDatabaseClient(getPool(), callback),
    withTransaction: (
      /** @type {(tx: import('./types.js').QueryExecutor) => Promise<unknown>} */ callback,
    ) => runDatabaseTransaction(getPool(), callback, queryMetrics),
    queryStats: () => queryMetrics.snapshot(),
    poolStats: () =>
      pool
        ? {
            max: poolLimit,
            total: pool.totalCount,
            idle: pool.idleCount,
            waiting: pool.waitingCount,
          }
        : null,
    close: () => (closing ||= pool ? pool.end() : Promise.resolve()),
  });
}

/** @param {import('./types.js').DatabaseDependencies} dependencies @param {import('./types.js').DatabaseConfig} configuration @returns {import('./types.js').DatabasePool} */
function initializeDatabasePool(dependencies, configuration) {
  const pool = dependencies.createPool(configuration);
  pool.on("error", dependencies.reportPoolError);
  try {
    dependencies.attachPool(pool);
  } catch (error) {
    void pool.end().catch(dependencies.reportPoolError);
    throw error;
  }
  return pool;
}
