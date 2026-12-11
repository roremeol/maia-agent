import {
  compareModelNames,
  fetchGeminiModelPage,
  formatGeminiModel,
  listGeminiGenerationModels,
  supportsGeminiGeneration,
} from "../../infra/maia/gemini-model-catalog.js";

class FakeGeminiCatalogFetch {
  constructor(pages) {
    this.pages = [...pages];
    this.calls = [];
  }

  async request(url, options) {
    this.calls.push({ url, options });
    const next = this.pages.shift();
    return {
      ok: next.status === 200,
      status: next.status,
      json: async () => next.payload,
    };
  }
}

test("Gemini catalog follows pages, filters generateContent and never puts key in URL", async () => {
  const fake = new FakeGeminiCatalogFetch([
    {
      status: 200,
      payload: {
        models: [
          {
            name: "models/gemini-z",
            supportedGenerationMethods: ["generateContent"],
          },
          {
            name: "models/embedding-x",
            supportedGenerationMethods: ["embedContent"],
          },
        ],
        nextPageToken: "second",
      },
    },
    {
      status: 200,
      payload: {
        models: [
          {
            name: "models/gemini-a",
            supportedGenerationMethods: ["generateContent"],
          },
          {
            name: "models/gemini-image",
            supportedGenerationMethods: ["embedContent"],
          },
        ],
      },
    },
  ]);
  const models = await listGeminiGenerationModels({
    apiKey: "test-secret",
    fetchRequest: fake.request.bind(fake),
  });
  expect(models.map((model) => model.name)).toEqual([
    "models/gemini-a",
    "models/gemini-z",
  ]);
  expect(fake.calls[1].url.searchParams.get("pageToken")).toBe("second");
  expect(fake.calls[0].url.toString()).not.toContain("test-secret");
  expect(fake.calls[0].options.headers["x-goog-api-key"]).toBe("test-secret");
});

test("Gemini catalog validates credential and API response without exposing response body", async () => {
  await expect(
    listGeminiGenerationModels({ apiKey: "", fetchRequest: async () => {} }),
  ).rejects.toThrow("GEMINI_API_KEY ausente");
  const denied = new FakeGeminiCatalogFetch([
    { status: 403, payload: { error: "private" } },
  ]);
  await expect(
    fetchGeminiModelPage(
      { apiKey: "secret", fetchRequest: denied.request.bind(denied) },
      "",
    ),
  ).rejects.toThrow("HTTP 403");
  const invalid = new FakeGeminiCatalogFetch([
    { status: 200, payload: { models: "bad" } },
  ]);
  await expect(
    fetchGeminiModelPage(
      { apiKey: "secret", fetchRequest: invalid.request.bind(invalid) },
      "",
    ),
  ).rejects.toThrow("esperado array models");
});

test("Gemini catalog formatting marks selected model and reports metadata only", () => {
  const model = {
    name: "models/gemini-test",
    baseModelId: "gemini-test",
    displayName: "Gemini Test",
    inputTokenLimit: 100,
    outputTokenLimit: 20,
    supportedGenerationMethods: ["generateContent"],
  };
  expect(supportsGeminiGeneration(model)).toBe(true);
  expect(
    supportsGeminiGeneration({
      ...model,
      supportedGenerationMethods: ["embedContent"],
    }),
  ).toBe(false);
  expect(
    compareModelNames({ name: "models/a" }, { name: "models/b" }),
  ).toBeLessThan(0);
  expect(formatGeminiModel(model, "gemini-test")).toContain("* gemini-test");
  expect(formatGeminiModel(model, "other")).toContain("  gemini-test");
});
