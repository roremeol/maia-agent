import { runner as migrationRunner } from "node-pg-migrate";
import { join } from "node:path";
import database from "infra/database";
import { ServiceError } from "infra/errors";

/** Run migrations on a reserved pool connection, leaving transaction control to node-pg-migrate.
 * @example const migrator = createMigrator({ database, migrationRunner, migrationsDirectory });
 * @param {{database: {withClient: (callback: (client: import('../infra/database/types.js').PoolClient) => Promise<unknown>) => Promise<unknown>}, migrationRunner: (options: object) => Promise<unknown>, migrationsDirectory: string}} dependencies
 */
export function createMigrator({
  database,
  migrationRunner,
  migrationsDirectory,
}) {
  async function runMigrations(dryRun) {
    try {
      return await database.withClient((client) =>
        migrationRunner({
          dbClient: client,
          dryRun,
          dir: migrationsDirectory,
          direction: "up",
          log: () => {}, //feito provisoriamente para remover os logs do modulo
          migrationsTable: "pgmigrations",
        }),
      );
    } catch (error) {
      throw new ServiceError({
        message: "Falha ao rodar as migrations",
        cause: error,
      });
    }
  }

  return Object.freeze({
    listPenddingMigrations: () => runMigrations(true),
    runPenddingMigrations: () => runMigrations(false),
  });
}

const migrator = createMigrator({
  database,
  migrationRunner,
  migrationsDirectory: join(process.cwd(), "infra", "migrations"),
});

export default migrator;
