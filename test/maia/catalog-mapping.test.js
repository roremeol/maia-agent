import {
  approveCatalogMapping,
  catalogFieldPaths,
  catalogShapeFingerprint,
  mappingModelInput,
  normalizeMappedCatalogProduct,
  proposeCatalogMapping,
  validateCatalogMapping,
} from "../../infra/maia/catalog-mapping.js";
import { MemoryMaiaStore } from "../../infra/maia/store.js";
import { maiaFixture } from "./fixtures.js";

class FakeMappingModel {
  constructor(mapping) {
    this.mapping = mapping;
    this.contexts = [];
  }

  async generate(context) {
    this.contexts.push(context);
    return { reply: JSON.stringify(this.mapping), toolCalls: [] };
  }
}

test("schema fingerprint depends on field paths, not product values", () => {
  const first = {
    isbn: "9781",
    livro: { titulo: "Uma Raposa", sinopse: "Para 3 anos" },
    custo: "SEGREDO",
  };
  const second = {
    isbn: "9782",
    livro: { titulo: "Um Gorila", sinopse: "Para 4 anos" },
    custo: "OUTRO",
  };
  expect(catalogFieldPaths(first)).toEqual([
    "isbn",
    "livro",
    "livro.sinopse",
    "livro.titulo",
  ]);
  expect(catalogShapeFingerprint(first)).toBe(catalogShapeFingerprint(second));
  expect(mappingModelInput(catalogFieldPaths(first)).message).not.toContain(
    "Uma Raposa",
  );
});

test("AI suggests a tenant-scoped mapping once for each supplier shape", async () => {
  const repository = new MemoryMaiaStore(maiaFixture());
  const model = new FakeMappingModel({
    id: ["isbn"],
    title: ["livro.titulo"],
    description: ["livro.sinopse"],
    isbn: ["isbn"],
  });
  const record = {
    isbn: "9781",
    livro: { titulo: "Uma Raposa", sinopse: "Para 3 anos" },
    segredo: "PRIVATE_42",
  };
  const input = { tenantId: "store-a", record, model, repository };
  const first = await proposeCatalogMapping(input);
  const cached = await proposeCatalogMapping({
    ...input,
    record: {
      isbn: "9782",
      livro: { titulo: "Outro", sinopse: "Texto" },
      segredo: "DIFFERENT",
    },
  });
  expect(cached).toEqual(first);
  expect(first.status).toBe("suggested");
  expect(model.contexts).toHaveLength(1);
  expect(JSON.stringify(model.contexts[0])).not.toContain("PRIVATE_42");
  await proposeCatalogMapping({ ...input, tenantId: "store-b" });
  expect(model.contexts).toHaveLength(2);
  await proposeCatalogMapping({
    ...input,
    record: { ...record, outro: "valor" },
  });
  expect(model.contexts).toHaveLength(3);
  await expect(normalizeMappedCatalogProduct(input)).rejects.toThrow(
    "não aprovado",
  );
  await approveCatalogMapping(input);
  expect(await normalizeMappedCatalogProduct(input)).toMatchObject({
    id: "9781",
    title: "Uma Raposa",
  });
  await expect(
    normalizeMappedCatalogProduct({ ...input, tenantId: "store-b" }),
  ).rejects.toThrow("não aprovado");
});

test("untrusted mapping cannot read secret fields or invent paths", async () => {
  const repository = new MemoryMaiaStore(maiaFixture());
  const record = {
    isbn: "9781",
    titulo: "Livro",
    custo_interno: "PRIVATE_COST_42",
  };
  expect(() =>
    validateCatalogMapping({ id: ["isbn"], title: ["custo_interno"] }, record),
  ).toThrow("Caminhos de title inválidos");
  expect(() =>
    validateCatalogMapping({ id: ["isbn"], title: ["nao_existe"] }, record),
  ).toThrow("Caminhos de title inválidos");
  expect(() =>
    validateCatalogMapping(
      { id: ["isbn"], title: ["titulo"], tenantId: ["isbn"] },
      record,
    ),
  ).toThrow("Campo de mapeamento tenantId");
  const model = new FakeMappingModel({
    id: ["isbn"],
    title: ["custo_interno"],
  });
  await expect(
    proposeCatalogMapping({ tenantId: "store-a", record, model, repository }),
  ).rejects.toThrow("Caminhos de title inválidos");
  expect(repository.catalogMappings.size).toBe(0);
});

test("mapping discovery skips executable getters in incoming objects", () => {
  const record = { isbn: "9781", titulo: "Livro" };
  Object.defineProperty(record, "sinopse", {
    enumerable: true,
    get() {
      throw new Error("getter executed");
    },
  });
  expect(catalogFieldPaths(record)).toEqual(["isbn", "titulo"]);
  expect(() =>
    validateCatalogMapping(
      { id: ["isbn"], title: ["titulo"], description: ["sinopse"] },
      record,
    ),
  ).toThrow("Caminhos de description inválidos");
});
