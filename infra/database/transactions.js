import { databaseServiceError, executeDatabaseQuery } from "./queries.js";
import {
  createTransactionScope,
  drainTransactionScope,
} from "./transaction-scope.js";

/** Own the transaction lifecycle on a single checked-out connection.
 * @example runDatabaseTransaction(pool, async (tx) => (await tx.query("SELECT 1")).rows)
 * @template T @param {import('./types.js').DatabasePool} pool
 * @param {(transaction: import('./types.js').QueryExecutor) => Promise<T>} callback
 * @param {import('./types.js').QueryMetrics} [metrics] @returns {Promise<T>}
 */
export async function runDatabaseTransaction(pool, callback, metrics) {
  if (typeof callback !== "function")
    throw new TypeError(
      "Transaction callback is not a function; expected async function(tx).",
    );
  const client = await acquireTransactionClient(pool);
  /** @type {import('./types.js').TransactionState} */
  const state = {
    active: true,
    failure: null,
    destroy: false,
    pending: new Set(),
  };
  const onError = (/** @type {Error} */ error) => {
    state.failure ||= databaseServiceError(error);
    state.destroy = true;
  };
  client.on("error", onError);
  try {
    return await executeTransaction(client, state, callback, metrics);
  } finally {
    state.active = false;
    client.removeListener("error", onError);
    client.release(state.destroy);
  }
}

/** @param {import('./types.js').DatabasePool} pool @returns {Promise<import('./types.js').PoolClient>} */
async function acquireTransactionClient(pool) {
  try {
    return await pool.connect();
  } catch (cause) {
    throw databaseServiceError(cause);
  }
}

/** @template T @param {import('./types.js').PoolClient} client @param {import('./types.js').TransactionState} state @param {(transaction: import('./types.js').QueryExecutor) => Promise<T>} callback @param {import('./types.js').QueryMetrics} [metrics] @returns {Promise<T>} */
async function executeTransaction(client, state, callback, metrics) {
  let started = false;
  try {
    await executeDatabaseQuery(client, "BEGIN");
    started = true;
    const result = await callback(
      createTransactionScope(client, state, metrics),
    );
    await drainTransactionScope(state);
    if (state.failure) throw state.failure;
    await commitTransaction(client, state);
    return result;
  } catch (error) {
    await drainTransactionScope(state);
    if (!started) {
      state.destroy = true;
      throw error;
    }
    await rollbackTransaction(client, state, error);
    throw error;
  }
}

/** A failed COMMIT has an uncertain outcome; never reuse or retry that connection.
 * @param {import('./types.js').PoolClient} client @param {import('./types.js').TransactionState} state @returns {Promise<void>}
 */
async function commitTransaction(client, state) {
  state.destroy = true;
  await executeDatabaseQuery(client, "COMMIT");
  if (state.failure) throw state.failure;
  state.destroy = false;
}

/** @param {import('./types.js').PoolClient} client @param {import('./types.js').TransactionState} state @param {unknown} original @returns {Promise<void>} */
async function rollbackTransaction(client, state, original) {
  try {
    await executeDatabaseQuery(client, "ROLLBACK");
  } catch (rollbackError) {
    state.destroy = true;
    throw databaseServiceError(
      new AggregateError(
        [original, rollbackError],
        "Transaction and rollback failed.",
      ),
    );
  }
}
