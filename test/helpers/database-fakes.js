import { EventEmitter } from "node:events";
import { createDatabaseService } from "../../infra/database/service.js";
import { readDatabaseConfig } from "../../infra/database/config.js";

export class FakePoolClient extends EventEmitter {
  commands = [];
  releases = [];
  failures = new Map();
  deferred = new Map();
  /** @param {import('../../infra/database/types.js').SqlQuery} query */
  async query(query) {
    this.commands.push(query);
    const text = typeof query === "string" ? query : query.text;
    if (this.deferred.has(text)) await this.deferred.get(text);
    if (this.failures.has(text)) throw this.failures.get(text);
    return { rows: [{ ok: true }], rowCount: 1 };
  }
  /** @param {boolean} [destroy] */
  release(destroy = false) {
    this.releases.push(destroy);
  }
}

export class FakeDatabasePool extends EventEmitter {
  totalCount = 0;
  idleCount = 0;
  waitingCount = 0;
  clients = [];
  queries = [];
  connectFailure;
  queryFailure;
  deferred = new Map();
  closeCount = 0;
  nextClient = new FakePoolClient();
  async connect() {
    if (this.connectFailure) throw this.connectFailure;
    const client = this.nextClient;
    this.nextClient = new FakePoolClient();
    this.clients.push(client);
    return client;
  }
  /** @param {import('../../infra/database/types.js').SqlQuery} query */
  async query(query) {
    this.queries.push(query);
    const text = typeof query === "string" ? query : query.text;
    if (this.deferred.has(text)) await this.deferred.get(text);
    if (this.queryFailure) throw this.queryFailure;
    return { rows: [{ value: 1 }], rowCount: 1 };
  }
  async end() {
    this.closeCount++;
  }
}

export class FakeDatabaseRuntime {
  clockMs = 0;
  pool = new FakeDatabasePool();
  configurations = [];
  attached = [];
  errors = [];
  attachmentError;
  service = createDatabaseService({
    readConfig: () =>
      readDatabaseConfig({
        DATABASE_URL: "postgresql://local:example@localhost/app",
      }),
    createPool: (config) => {
      this.configurations.push(config);
      return this.pool;
    },
    attachPool: (pool) => {
      if (this.attachmentError) throw this.attachmentError;
      this.attached.push(pool);
    },
    reportPoolError: (error) => {
      this.errors.push(error);
    },
    now: () => this.clockMs,
  });
}

export class QueryBarrier {
  resolve;
  promise = new Promise((resolve) => {
    this.resolve = resolve;
  });
}
