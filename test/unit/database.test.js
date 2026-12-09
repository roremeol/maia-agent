import {
  FakeDatabaseRuntime,
  QueryBarrier,
} from "../helpers/database-fakes.js";
import { ServiceError, ValidationError } from "../../infra/errors.js";
test("reserved client stays on the pool and is released after callback", async () => {
  const runtime = new FakeDatabaseRuntime();
  const result = await runtime.service.withClient(async (client) => {
    await client.query("SELECT migration");
    return "done";
  });
  expect(result).toBe("done");
  expect(runtime.pool.clients[0].commands).toEqual(["SELECT migration"]);
  expect(runtime.pool.clients[0].releases).toEqual([false]);
  expect(runtime.pool.closeCount).toBe(0);
});
test("reserved client is released when callback fails", async () => {
  const runtime = new FakeDatabaseRuntime();
  const failure = new Error("migration failed");
  await expect(
    runtime.service.withClient(async () => {
      throw failure;
    }),
  ).rejects.toBe(failure);
  expect(runtime.pool.clients[0].releases).toEqual([false]);
});
test("lazy pool is created and attached once, and queries do not close it", async () => {
  const runtime = new FakeDatabaseRuntime();
  expect(runtime.configurations.length).toBe(0);
  const sql = {
    text: "SELECT $1",
    values: ["private-value"],
  };
  const results = await Promise.all([
    runtime.service.query(sql),
    runtime.service.query(sql),
  ]);
  expect(runtime.configurations.length).toBe(1);
  expect(runtime.attached).toEqual([runtime.pool]);
  expect(runtime.pool.queries[0]).toBe(sql);
  expect(runtime.pool.closeCount).toBe(0);
  expect(results[0].rows).toEqual([
    {
      value: 1,
    },
  ]);
});
test("pool statistics use the configured limit without creating a connection", async () => {
  const runtime = new FakeDatabaseRuntime();
  expect(runtime.service.poolStats()).toBeNull();
  await runtime.service.query("SELECT 1");
  runtime.pool.totalCount = 4;
  runtime.pool.idleCount = 1;
  runtime.pool.waitingCount = 2;
  expect(runtime.service.poolStats()).toEqual({
    max: 5,
    total: 4,
    idle: 1,
    waiting: 2,
  });
  expect(runtime.pool.queries).toEqual(["SELECT 1"]);
});
test("application queries are timed while status probes leave the mean unchanged", async () => {
  const runtime = new FakeDatabaseRuntime();
  const barrier = new QueryBarrier();
  runtime.pool.deferred.set("SELECT slow", barrier.promise);
  const pending = runtime.service.query("SELECT slow");
  expect(runtime.service.queryStats().sample_size).toBe(0);
  runtime.clockMs = 12;
  barrier.resolve();
  await pending;
  expect(runtime.service.queryStats()).toMatchObject({
    average_duration_ms: 12,
    sample_size: 1,
  });

  runtime.clockMs = 100;
  await runtime.service.probe("SELECT status");
  expect(runtime.service.queryStats()).toMatchObject({
    average_duration_ms: 12,
    sample_size: 1,
  });
});

test("transaction SQL contributes to latency but lifecycle commands do not", async () => {
  const runtime = new FakeDatabaseRuntime();
  const barrier = new QueryBarrier();
  runtime.pool.nextClient.deferred.set("SELECT business", barrier.promise);
  const operation = runtime.service.withTransaction((tx) =>
    tx.query("SELECT business"),
  );
  await new Promise(setImmediate);
  runtime.clockMs = 20;
  barrier.resolve();
  await operation;
  expect(runtime.service.queryStats()).toMatchObject({
    average_duration_ms: 20,
    sample_size: 1,
  });
});

test("failed queries remain in the timing sample", async () => {
  const runtime = new FakeDatabaseRuntime();
  runtime.pool.queryFailure = new Error("private database failure");
  await expect(runtime.service.query("SELECT bad")).rejects.toThrow(
    ServiceError,
  );
  expect(runtime.service.queryStats()).toMatchObject({
    sample_size: 1,
    failed_queries: 1,
  });
});
test("pool idle errors are observed without an uncaught error event", async () => {
  const runtime = new FakeDatabaseRuntime();
  await runtime.service.query("SELECT 1");
  const failure = new Error("private backend detail");
  runtime.pool.emit("error", failure);
  expect(runtime.errors).toEqual([failure]);
});
test("ordinary query failures have safe public errors and preserve cause", async () => {
  const runtime = new FakeDatabaseRuntime();
  runtime.pool.queryFailure = new Error("password-secret");
  let failure;
  try {
    await runtime.service.query("bad SQL");
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeInstanceOf(ServiceError);
  expect(failure.cause).toBe(runtime.pool.queryFailure);
  expect(JSON.stringify(failure)).not.toContain("password-secret");
});
test("transaction runs BEGIN, queries and COMMIT on one client and returns the callback result", async () => {
  const runtime = new FakeDatabaseRuntime();
  const first = {
    text: "INSERT INTO example VALUES ($1)",
    values: [1],
  };
  const result = await runtime.service.withTransaction(async (tx) => {
    expect(Object.keys(tx)).toEqual(["query"]);
    await tx.query(first);
    await tx.query("SELECT 1");
    return "completed";
  });
  const client = runtime.pool.clients[0];
  expect(result).toBe("completed");
  expect(client.commands).toEqual(["BEGIN", first, "SELECT 1", "COMMIT"]);
  expect(client.releases).toEqual([false]);
  expect(client.listenerCount("error")).toBe(0);
  expect(runtime.pool.queries).toEqual([]);
});
test("callback errors preserve domain identity and rollback before release", async () => {
  const runtime = new FakeDatabaseRuntime();
  const failure = new ValidationError({
    message: "Invalid business rule",
  });
  await expect(
    runtime.service.withTransaction(async () => {
      throw failure;
    }),
  ).rejects.toBe(failure);
  expect(runtime.pool.clients[0].commands).toEqual(["BEGIN", "ROLLBACK"]);
  expect(runtime.pool.clients[0].releases).toEqual([false]);
});
for (const command of ["BEGIN", "SELECT broken", "COMMIT", "ROLLBACK"]) {
  test(`failure during ${command} releases exactly once and discards uncertain connections`, async () => {
    const runtime = new FakeDatabaseRuntime();
    const client = runtime.pool.nextClient;
    client.failures.set(command, new Error(`failed ${command}`));
    await expect(
      runtime.service.withTransaction(async (tx) => {
        if (command === "ROLLBACK") throw new Error("original domain failure");
        await tx.query("SELECT broken");
      }),
    ).rejects.toThrow(ServiceError);
    expect(client.releases).toEqual([true]);
    expect(client.commands.at(-1)).toBe(
      command === "BEGIN" ? "BEGIN" : "ROLLBACK",
    );
  });
}
test("a swallowed SQL failure still prevents commit and further queries", async () => {
  const runtime = new FakeDatabaseRuntime();
  const client = runtime.pool.nextClient;
  client.failures.set("broken", new Error("SQL error"));
  await expect(
    runtime.service.withTransaction(async (tx) => {
      await expect(tx.query("broken")).rejects.toThrow();
      await expect(tx.query("must not execute")).rejects.toThrow();
      return "misleading success";
    }),
  ).rejects.toThrow(ServiceError);
  expect(client.commands).toEqual(["BEGIN", "broken", "ROLLBACK"]);
});
test("acquisition failure never invokes the callback or releases an unacquired client", async () => {
  const runtime = new FakeDatabaseRuntime();
  runtime.pool.connectFailure = new Error("timeout acquiring connection");
  let invoked = false;
  await expect(
    runtime.service.withTransaction(async () => {
      invoked = true;
    }),
  ).rejects.toThrow(ServiceError);
  expect(invoked).toBe(false);
  expect(runtime.pool.clients).toEqual([]);
});
test("rollback failure preserves both errors privately", async () => {
  const runtime = new FakeDatabaseRuntime();
  const original = new Error("original");
  const rollback = new Error("rollback");
  runtime.pool.nextClient.failures.set("ROLLBACK", rollback);
  let failure;
  try {
    await runtime.service.withTransaction(async () => {
      throw original;
    });
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeInstanceOf(ServiceError);
  expect(failure.cause).toBeInstanceOf(AggregateError);
  expect(failure.cause.errors[0]).toBe(original);
  expect(failure.cause.errors[1].cause).toBe(rollback);
});
test("concurrent transactions use independent clients", async () => {
  const runtime = new FakeDatabaseRuntime();
  await Promise.all(
    [1, 2].map((id) =>
      runtime.service.withTransaction(async (tx) =>
        tx.query({
          text: "SELECT $1",
          values: [id],
        }),
      ),
    ),
  );
  expect(runtime.pool.clients.length).toBe(2);
  expect(runtime.pool.clients[0]).not.toBe(runtime.pool.clients[1]);
  for (const client of runtime.pool.clients)
    expect(client.releases).toEqual([false]);
});
test("escaped transaction facade rejects use after release", async () => {
  const runtime = new FakeDatabaseRuntime();
  const tx = await runtime.service.withTransaction(
    async (transaction) => transaction,
  );
  await expect(tx.query("late query")).rejects.toThrow(/closed/);
  expect(runtime.pool.clients[0].commands).toEqual(["BEGIN", "COMMIT"]);
});
test("pending query is drained before callback failure rollback", async () => {
  const runtime = new FakeDatabaseRuntime();
  const barrier = new QueryBarrier();
  const client = runtime.pool.nextClient;
  client.deferred.set("slow query", barrier.promise);
  const failure = new Error("callback failed");
  const operation = runtime.service.withTransaction(async (tx) => {
    void tx.query("slow query");
    throw failure;
  });
  await new Promise(setImmediate);
  expect(client.commands).toEqual(["BEGIN", "slow query"]);
  barrier.resolve();
  await expect(operation).rejects.toBe(failure);
  expect(client.commands).toEqual(["BEGIN", "slow query", "ROLLBACK"]);
});
test("query submitted without await cannot conceal a failed statement", async () => {
  const runtime = new FakeDatabaseRuntime();
  runtime.pool.nextClient.failures.set(
    "broken",
    new Error("statement failure"),
  );
  await expect(
    runtime.service.withTransaction(async (tx) => {
      void tx.query("broken");
    }),
  ).rejects.toThrow(ServiceError);
  expect(runtime.pool.clients[0].commands.includes("COMMIT")).toBeFalsy();
});
test("connection error during callback is observed and prevents commit", async () => {
  const runtime = new FakeDatabaseRuntime();
  const client = runtime.pool.nextClient;
  await expect(
    runtime.service.withTransaction(async () => {
      client.emit("error", new Error("disconnect"));
    }),
  ).rejects.toThrow(ServiceError);
  expect(client.releases).toEqual([true]);
});
test("closing is explicit, idempotent and terminal, including an unused pool", async () => {
  for (const useFirst of [true, false]) {
    const runtime = new FakeDatabaseRuntime();
    if (useFirst) await runtime.service.query("SELECT 1");
    await Promise.all([runtime.service.close(), runtime.service.close()]);
    expect(runtime.pool.closeCount).toBe(useFirst ? 1 : 0);
    expect(() => runtime.service.query("SELECT 1")).toThrow(/closed/);
  }
});
test("attachment failure cleans up the allocated pool", async () => {
  const runtime = new FakeDatabaseRuntime();
  runtime.attachmentError = new Error("attach failed");
  expect(() => runtime.service.query("SELECT 1")).toThrow(/attach failed/);
  expect(runtime.pool.closeCount).toBe(1);
});
test("invalid transaction callback never checks out a connection", async () => {
  const runtime = new FakeDatabaseRuntime();
  await expect(runtime.service.withTransaction(null)).rejects.toThrow(
    TypeError,
  );
  expect(runtime.pool.clients).toEqual([]);
});
