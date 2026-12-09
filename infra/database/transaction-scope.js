import { executeDatabaseQuery } from "./queries.js";

/** Expose only queries, never release/end or the pool itself.
 * @example createTransactionScope(client, state)
 * @param {import('./types.js').PoolClient} client @param {import('./types.js').TransactionState} state
 * @param {import('./types.js').QueryMetrics} [metrics] @returns {import('./types.js').QueryExecutor}
 */
export function createTransactionScope(client, state, metrics) {
  return Object.freeze({
    query: (query) => trackTransactionQuery(client, state, query, metrics),
  });
}

/** @param {import('./types.js').PoolClient} client @param {import('./types.js').TransactionState} state @param {import('./types.js').SqlQuery} query @param {import('./types.js').QueryMetrics} [metrics] @returns {Promise<import('./types.js').SqlResult>} */
function trackTransactionQuery(client, state, query, metrics) {
  if (!state.active)
    return Promise.reject(
      new Error(
        "Transaction is closed; expected query inside the active callback.",
      ),
    );
  if (state.failure) return Promise.reject(state.failure);
  const pending = executeDatabaseQuery(client, query, metrics);
  state.pending.add(pending);
  pending.then(
    () => state.pending.delete(pending),
    (error) => {
      state.failure ||= error;
      state.destroy = true;
      state.pending.delete(pending);
    },
  );
  return pending;
}

/** Drain submitted queries before COMMIT/ROLLBACK and reject later submissions.
 * @example await drainTransactionScope(state)
 * @param {import('./types.js').TransactionState} state @returns {Promise<void>}
 */
export async function drainTransactionScope(state) {
  state.active = false;
  await Promise.allSettled([...state.pending]);
}
