import orchestrator from "test/orchestrator.js";
import database from "infra/database.js";
import { PostgresMaiaStore } from "infra/maia/postgres-store.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPenddingMigrations();
});

test("MAIA storage isolates store, buyer and merchant records in PostgreSQL", async () => {
  const repository = new PostgresMaiaStore(database);
  await seedMaiaRecords(database);
  expect(await repository.findStore("store-b")).toMatchObject({
    id: "store-b",
  });
  await verifyStoreIdentity(repository);
  await verifyAssistantProfile(repository);
  await verifyCatalogOrder(repository);
  await verifyStoreOffer(repository);
  await verifyCatalogMapping(repository);
  await verifyAudit(repository);
});

async function verifyStoreIdentity(repository) {
  expect((await repository.findStore("store-a")).modelStrategies).toEqual([
    { provider: "gemini", modelId: "gemini-3.8-flash" },
  ]);
  expect(await repository.resolveActor("store-a", "buyer-a")).toMatchObject({
    kind: "buyer",
    role: null,
  });
  expect(await repository.resolveActor("store-b", "buyer-a")).toBeNull();
}

async function verifyAssistantProfile(repository) {
  expect((await repository.findStore("store-a")).assistantProfile).toEqual({
    businessType: "retail",
    tone: "warm",
    catalogSource: "store_catalog",
  });
  const profile = {
    businessType: "bookstore",
    tone: "concise",
    catalogSource: "supplier_sample",
  };
  expect(await repository.saveAssistantProfile("store-a", profile, 1)).toBe(2);
  expect((await repository.findStore("store-a")).assistantProfile).toEqual(
    profile,
  );
  await expect(
    repository.saveAssistantProfile("store-a", profile, 1),
  ).rejects.toThrow("revisão atual");
  expect((await repository.findStore("store-b")).assistantProfileRevision).toBe(
    1,
  );
}

async function verifyCatalogOrder(repository) {
  expect(await repository.searchProducts("store-a", "3 anos")).toEqual([
    {
      id: "book-google",
      title: "Livro Google",
      isbn: "9780000000001",
      evidence:
        "Uma história longa sobre animais. Indicado a partir de 3 anos.",
    },
  ]);
  expect(await repository.searchProducts("store-b", "Google")).toHaveLength(0);
  expect(await repository.findOrder("store-a", "buyer-a", "order-a")).toEqual({
    id: "order-a",
    status: "paid",
  });
  expect(
    await repository.findOrder("store-b", "buyer-a", "order-a"),
  ).toBeNull();
  expect(
    await repository.findOrder("store-a", "buyer-b", "order-a"),
  ).toBeNull();
}

async function verifyStoreOffer(repository) {
  const offer = await repository.findOffer("store-a", "book-google");
  expect(offer).toMatchObject({
    priceMinor: "4290",
    currency: "BRL",
    quantity: null,
  });
  expect(await repository.findOffer("store-b", "book-google")).toBeNull();
  expect((await repository.findStore("store-a")).inventoryMode).toBe(
    "untracked",
  );
}

async function verifyAudit(repository) {
  await repository.recordAudit({
    tenantId: "store-a",
    event: "tool_denied",
    at: "2026-12-10T12:00:00.000Z",
  });
  const audit = await database.query({
    text: "SELECT tenant_id, event FROM maia_audit_events WHERE tenant_id = $1",
    values: ["store-a"],
  });
  expect(audit.rows).toEqual([{ tenant_id: "store-a", event: "tool_denied" }]);
}

async function verifyCatalogMapping(repository) {
  const entry = {
    tenantId: "store-a",
    fingerprint: "shape-1",
    mapping: { id: ["isbn"], title: ["titulo"] },
    status: "suggested",
  };
  await repository.saveCatalogMapping(entry);
  expect(await repository.findCatalogMapping("store-a", "shape-1")).toEqual(
    entry,
  );
  expect(await repository.findCatalogMapping("store-b", "shape-1")).toBeNull();
  await repository.approveCatalogMapping("store-a", "shape-1");
  expect(
    (await repository.findCatalogMapping("store-a", "shape-1")).status,
  ).toBe("approved");
}

/** Seed only synthetic records for the PostgreSQL authorization check.
 * @example await seedMaiaRecords(database)
 * @param {{query:(statement:object)=>Promise<object>}} executor
 */
async function seedMaiaRecords(executor) {
  await seedStores(executor);
  await seedBuyers(executor);
  await seedCommercialFacts(executor);
}

async function seedStores(executor) {
  for (const tenantId of ["store-a", "store-b"]) {
    await executor.query({
      text: "INSERT INTO maia_tenants (id, display_name, locale, currency, time_zone, domains, tools, policy_version, model_strategies) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
      values: [
        tenantId,
        tenantId,
        "pt-BR",
        "BRL",
        "America/Sao_Paulo",
        ["shop.example.test"],
        ["catalog.search", "order.read"],
        "e1.2",
        JSON.stringify([{ provider: "gemini", modelId: "gemini-3.8-flash" }]),
      ],
    });
  }
}

async function seedBuyers(executor) {
  for (const buyerId of ["buyer-a", "buyer-b"]) {
    await executor.query({
      text: "INSERT INTO maia_identities (tenant_id, id, kind) VALUES ($1, $2, $3)",
      values: ["store-a", buyerId, "buyer"],
    });
  }
}

async function seedCommercialFacts(executor) {
  await executor.query({
    text: "INSERT INTO maia_products (tenant_id, id, title, description, isbn) VALUES ($1, $2, $3, $4, $5)",
    values: [
      "store-a",
      "book-google",
      "Livro Google",
      "Uma história longa sobre animais. Indicado a partir de 3 anos.",
      "9780000000001",
    ],
  });
  await executor.query({
    text: "INSERT INTO maia_offers (tenant_id, product_id, price_minor, currency, quantity, verified_at, expires_at) VALUES ($1, $2, $3, $4, $5, $6, $7)",
    values: [
      "store-a",
      "book-google",
      4290,
      "BRL",
      null,
      "2026-12-10T10:00:00Z",
      "2026-12-11T10:00:00Z",
    ],
  });
  await executor.query({
    text: "INSERT INTO maia_orders (tenant_id, id, buyer_id, status) VALUES ($1, $2, $3, $4)",
    values: ["store-a", "order-a", "buyer-a", "paid"],
  });
}
