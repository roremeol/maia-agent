import {
  normalizeCatalogProduct,
  firstMappedText,
  mappedDescription,
  mappedValue,
} from "../../infra/maia/catalog-normalizer.js";
import {
  catalogAgeSuitability,
  catalogEvidence,
  catalogTokens,
  foldCatalogText,
  scoreCatalogCandidate,
} from "../../infra/maia/catalog-retrieval.js";
import { MemoryMaiaStore } from "../../infra/maia/store.js";
import { createTerminalDemoFixture } from "../../infra/maia/terminal-demo.js";

test("connector mapping accepts different public field names without exposing supplier secrets", () => {
  const raw = {
    barras: 9786581776138,
    titulo_site: '"Uma Raposa"',
    sinopse: "Indicado a partir de 3 anos.",
    link_capa: "https://example.test/cover.jpg",
    desconto: 40,
    custo_interno: "PRIVATE_COST_8",
  };
  const product = normalizeCatalogProduct(raw, {
    id: ["barras"],
    title: ["titulo_site"],
    description: ["sinopse"],
    isbn: ["barras"],
    cover: ["link_capa"],
  });
  expect(product).toMatchObject({
    id: "9786581776138",
    title: "Uma Raposa",
    isbn: "9786581776138",
  });
  expect(JSON.stringify(product)).not.toContain("PRIVATE_COST_8");
  expect(JSON.stringify(product)).not.toContain("desconto");
  expect(firstMappedText({ book: { name: "Livro" } }, ["book.name"])).toBe(
    "Livro",
  );
  expect(mappedDescription({ blocks: ["Texto", "Livre"] }, ["blocks"])).toBe(
    "Texto Livre",
  );
  expect(mappedValue({ book: { title: "X" } }, "book.title")).toBe("X");
  expect(mappedValue({}, "__proto__.secret")).toBeUndefined();
  expect(
    normalizeCatalogProduct(
      { id: "p1", title: "Livro" },
      { id: ["id"], title: ["title"] },
    ).description,
  ).toBe("");
});

test("retrieval finds age evidence at the end of long free text and rejects 13 years", () => {
  const longDescription = `${"Uma narrativa de animais e números. ".repeat(120)} Indicado para leitores a partir de 3 anos.`;
  const young = { title: "Um Gorila", description: longDescription };
  const teen = {
    title: "Jornada Adolescente",
    description: "Indicado a partir de 13 anos.",
  };
  expect(
    scoreCatalogCandidate(young, "presente para filho de 3 anos"),
  ).toBeGreaterThan(0);
  expect(scoreCatalogCandidate(teen, "presente para filho de 3 anos")).toBe(0);
  expect(catalogEvidence(longDescription, "3 anos")).toContain(
    "a partir de 3 anos",
  );
  expect(catalogEvidence(longDescription, "3 anos").length).toBeLessThanOrEqual(
    600,
  );
  expect(
    catalogEvidence(`${"palavra ".repeat(800)}indicado para 3 anos`, "3 anos"),
  ).toContain("3 anos");
  expect(catalogTokens("livro para criança de 3 anos")).toContain("crianca");
  expect(foldCatalogText("Histórias")).toBe("historias");
  expect(catalogAgeSuitability("Indicado a partir de 3 anos.", 6)).toBe(
    "minimum",
  );
  expect(catalogAgeSuitability("Voltado a crianças de 0 a 3 anos.", 6)).toBe(
    "outside",
  );
  expect(catalogAgeSuitability("For readers age 13.", 6)).toBe("outside");
  expect(
    catalogEvidence(
      `${"Uma história de animais. ".repeat(100)} A partir de 3 anos.`,
      "6 anos",
    ),
  ).toContain("A partir de 3 anos");
  expect(catalogTokens("ela ama bichos")).toContain("animals");
});

test("terminal catalog exposes only evidence and source ID, not full description or cover URL", () => {
  const repository = new MemoryMaiaStore(createTerminalDemoFixture());
  const matches = repository.searchProducts("grio-demo", "3 anos");
  expect(matches.length).toBeGreaterThanOrEqual(3);
  expect(matches[0]).toHaveProperty("isbn");
  expect(matches[0]).toHaveProperty("evidence");
  expect(JSON.stringify(matches)).not.toContain("b2b.cataventobr.com.br");
  expect(JSON.stringify(matches)).not.toContain("price");
  expect(repository.searchProducts("grio-demo", "catálogo")).toHaveLength(5);
  expect(
    repository.searchProducts("grio-demo", "6 anos").map(({ title }) => title),
  ).toContain("Um Gorila");
  expect(
    repository.searchProducts("grio-demo", "6 anos").map(({ title }) => title),
  ).not.toContain("O Maiô da Dona Aranha");
  expect(
    repository.searchProducts("grio-demo", "bichos").map(({ title }) => title),
  ).toEqual(["Uma Raposa - Um Livro de Contar (e de Suspense)", "Um Gorila"]);
  expect(
    repository.searchProducts("grio-demo", "A Casa")[0].evidence,
  ).toContain("idade exata");
});
