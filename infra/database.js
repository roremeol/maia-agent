import pg from "pg";
import { attachDatabasePool } from "@vercel/functions";
import { performance } from "node:perf_hooks";
import { readDatabaseConfig } from "./database/config.js";
import { createDatabaseService } from "./database/service.js";

/** Keep one pool across Next.js module reloads and warm serverless invocations. */
const runtime =
  /** @type {typeof globalThis & { __baseWebDatabase?: ReturnType<typeof createDatabaseService> }} */ (
    globalThis
  );

runtime.__baseWebDatabase ||= createDatabaseService({
  readConfig: () => readDatabaseConfig(process.env),
  createPool: (configuration) => new pg.Pool(configuration),
  attachPool: (pool) => {
    if (process.env.VERCEL === "1") attachDatabasePool(pool);
  },
  reportPoolError: () => {
    // Driver messages may include query values or credentials; log only a stable event.
    console.error(
      JSON.stringify({ level: "error", event: "database_pool_error" }),
    );
  },
  now: () => performance.now(),
});

export default runtime.__baseWebDatabase;
