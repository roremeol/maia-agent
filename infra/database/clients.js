import { databaseServiceError } from "./queries.js";

/** Reserve one pool connection for work that manages its own transaction.
 * @example await withDatabaseClient(pool, (client) => migrationRunner({ dbClient: client }));
 * @param {import('./types.js').DatabasePool} pool
 * @param {(client: import('./types.js').PoolClient) => Promise<unknown>} callback
 */
export async function withDatabaseClient(pool, callback) {
  let client;
  try {
    client = await pool.connect();
  } catch (error) {
    throw databaseServiceError(error);
  }
  try {
    return await callback(client);
  } finally {
    client.release();
  }
}
