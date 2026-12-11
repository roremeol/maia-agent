import {
  ageFromMessage,
  maiaModelContract,
  maiaReply,
  requireMaiaLocale,
} from "../../infra/maia/maia-locale.js";
import { buildMaiaInstruction } from "../../infra/maia/assistant-profile.js";
import {
  createStorePolicy,
  validateCommercialReply,
} from "../../infra/maia/policy.js";
import {
  catalogEvidence,
  scoreCatalogCandidate,
} from "../../infra/maia/catalog-retrieval.js";
import { MemoryMaiaStore } from "../../infra/maia/store.js";
import {
  catalogFollowupQuery,
  isCartIntent,
  modelInput,
  runMaia,
  validateCatalogGrounding,
} from "../../infra/maia/runtime.js";
import { geminiRequest } from "../../infra/maia/gemini-model.js";
import { openAiRequest } from "../../infra/maia/openai-model.js";
import { maiaFixture } from "./fixtures.js";

test("both supported locales have complete instructions and server replies", async () => {
  const fixture = maiaFixture();
  const englishPolicy = createStorePolicy(fixture.stores[1]);
  const instruction = buildMaiaInstruction(englishPolicy);
  expect(instruction).toContain(
    "You are this store's sales and support assistant",
  );
  expect(instruction).toContain("Respond in English");
  expect(instruction).not.toContain("Você");
  expect(maiaModelContract("en-US", ["catalog.search"])).toContain(
    "Respond with JSON",
  );
  expect(maiaModelContract("pt-BR", [])).toContain("Responda JSON");
  expect(maiaReply("en-US", "scope")).toContain("this store");
  expect(
    maiaReply("en-US", "cartSelected", {
      title: "Animal Counting",
      isbn: "9781",
    }),
  ).toContain("cannot add it");
  expect(requireMaiaLocale("pt-BR")).toBe("pt-BR");
  expect(() => requireMaiaLocale("fr-FR")).toThrow("expected pt-BR or en-US");
  expect(() =>
    createStorePolicy({ ...fixture.stores[1], locale: "fr-FR" }),
  ).toThrow("Locale fr-FR");
  const context = modelInput("hello", englishPolicy);
  expect(geminiRequest(context).systemInstruction.parts[0].text).not.toContain(
    "Responda",
  );
  expect(openAiRequest("model-test", context).instructions).toContain(
    "Respond with JSON",
  );
  const repository = new MemoryMaiaStore(fixture);
  const trace = await runMaia({
    actor: { tenantId: "store-b", id: "buyer-c" },
    message: "search the web",
    repository,
    models: [],
    clock: () => new Date(),
  });
  expect(trace.reply).toContain("this store");
});

test("English age and product claims use the same catalog and safety rules", () => {
  const young = {
    title: "Animal Counting",
    description: "A counting book for children age 3.",
  };
  const teen = { title: "Teen Guide", description: "For readers age 13." };
  expect(ageFromMessage("my child is 3 years old")).toBe(3);
  expect(ageFromMessage("a 3-year-old child")).toBe(3);
  expect(scoreCatalogCandidate(young, "book for 3 years old")).toBeGreaterThan(
    0,
  );
  expect(
    scoreCatalogCandidate(
      { title: "Animal Stories", description: "Stories about animals." },
      "bichos",
    ),
  ).toBeGreaterThan(0);
  expect(scoreCatalogCandidate(teen, "book for 3 years old")).toBe(0);
  expect(
    catalogEvidence(
      `${"A long story. ".repeat(100)} For children age 3.`,
      "3 years old",
    ),
  ).toContain("age 3");
  expect(validateCommercialReply("We have this in stock for $42.", [])).toBe(
    false,
  );
  expect(
    validateCommercialReply("I found this in the store catalog.", []),
  ).toBe(true);
  expect(catalogFollowupQuery("books for 3 years old", [])).toContain(
    "3 years old",
  );
  expect(catalogFollowupQuery("new arrivals", [])).toBe("catalog");
  expect(isCartIntent("add to cart")).toBe(true);
  expect(
    validateCatalogGrounding("What age is the reader?", [], "Tell me more", [
      { user: "3 years old", assistant: "Sure" },
    ]),
  ).toBe(false);
});
