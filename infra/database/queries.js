import { ServiceError } from "../errors.js";

/** Preserve driver details privately, with a stable public response.
 * @example executeDatabaseQuery(pool, {text: "SELECT $1", values: [1]})
 * @param {import('./types.js').QueryExecutor} executor @param {import('./types.js').SqlQuery} query
 * @param {import('./types.js').QueryMetrics} [metrics] @returns {Promise<import('./types.js').SqlResult>}
 */
export async function executeDatabaseQuery(executor, query, metrics) {
  const startedAt = metrics?.now();
  let failed = false;
  try {
    return await executor.query(query);
  } catch (cause) {
    failed = true;
    throw databaseServiceError(cause);
  } finally {
    if (metrics) metrics.record(metrics.now() - startedAt, failed);
  }
}

/** Wrap infrastructure failures without converting domain errors.
 * @example databaseServiceError(connectionError)
 * @param {unknown} cause @returns {ServiceError}
 */
export function databaseServiceError(cause) {
  return new ServiceError({
    message: "Não foi possível executar a operação no banco de dados.",
    cause,
  });
}
