import { createMigrator } from "../../models/migrator.js";
import { FakePoolClient } from "../helpers/database-fakes.js";
import { ServiceError } from "../../infra/errors.js";

class FakeMigratorDatabase {
  client = new FakePoolClient();
  async withClient(callback) {
    return callback(this.client);
  }
}

class FakeMigrationRunner {
  calls = [];
  failure;
  async run(options) {
    this.calls.push(options);
    if (this.failure) throw this.failure;
    return ["migration-result"];
  }
}

test("migration listing and execution reserve a client with the correct runner options", async () => {
  const database = new FakeMigratorDatabase();
  const runner = new FakeMigrationRunner();
  const migrator = createMigrator({
    database,
    migrationRunner: runner.run.bind(runner),
    migrationsDirectory: "/example/migrations",
  });
  await expect(migrator.listPenddingMigrations()).resolves.toEqual([
    "migration-result",
  ]);
  await expect(migrator.runPenddingMigrations()).resolves.toEqual([
    "migration-result",
  ]);
  expect(runner.calls.map(({ dryRun }) => dryRun)).toEqual([true, false]);
  expect(runner.calls[0]).toMatchObject({
    dbClient: database.client,
    dir: "/example/migrations",
    direction: "up",
    migrationsTable: "pgmigrations",
  });
  expect(runner.calls[0]).not.toHaveProperty("databaseUrl");
});

test("migration runner failure is wrapped with its cause", async () => {
  const runner = new FakeMigrationRunner();
  runner.failure = new Error("private database detail");
  const migrator = createMigrator({
    database: new FakeMigratorDatabase(),
    migrationRunner: runner.run.bind(runner),
    migrationsDirectory: "/example/migrations",
  });
  await expect(migrator.runPenddingMigrations()).rejects.toMatchObject({
    cause: runner.failure,
  });
});
