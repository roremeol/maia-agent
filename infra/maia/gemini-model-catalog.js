const GEMINI_MODELS_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models";

/** List models advertised for Gemini generateContent, following all API pages.
 * @example await listGeminiGenerationModels({apiKey:"key",fetchRequest:fetch})
 * @param {{apiKey:string,fetchRequest:typeof fetch}} dependencies
 */
export async function listGeminiGenerationModels(dependencies) {
  if (!dependencies.apiKey)
    throw new Error(
      "GEMINI_API_KEY ausente; esperado valor em .env.development.",
    );
  const models = [];
  let pageToken = "";
  for (let page = 0; page < 20; page += 1) {
    const response = await fetchGeminiModelPage(dependencies, pageToken);
    models.push(...response.models.filter(supportsGeminiGeneration));
    if (!response.nextPageToken) return models.sort(compareModelNames);
    pageToken = response.nextPageToken;
  }
  throw new Error(
    "Catálogo Gemini excedeu 20 páginas; esperado paginação finita.",
  );
}

/** Fetch one page with the key in a header, never in the URL or error text.
 * @example await fetchGeminiModelPage(dependencies, "next-token")
 * @param {{apiKey:string,fetchRequest:typeof fetch}} dependencies @param {string} pageToken
 */
export async function fetchGeminiModelPage(dependencies, pageToken) {
  const url = new URL(GEMINI_MODELS_ENDPOINT);
  url.searchParams.set("pageSize", "100");
  if (pageToken) url.searchParams.set("pageToken", pageToken);
  const response = await dependencies.fetchRequest(url, {
    headers: { "x-goog-api-key": dependencies.apiKey },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok)
    throw new Error(
      `Gemini models.list retornou HTTP ${response.status}; esperado 2xx.`,
    );
  const payload = await response.json();
  if (!Array.isArray(payload?.models))
    throw new Error(
      "Resposta Gemini models.list inválida; esperado array models.",
    );
  return payload;
}

/** Keep only Gemini models whose metadata advertises content generation.
 * @example supportsGeminiGeneration({name:"models/gemini-x",supportedGenerationMethods:["generateContent"]})
 * @param {object} model
 */
export function supportsGeminiGeneration(model) {
  return (
    typeof model?.name === "string" &&
    model.name.startsWith("models/gemini-") &&
    Array.isArray(model.supportedGenerationMethods) &&
    model.supportedGenerationMethods.includes("generateContent")
  );
}

/** Sort model IDs for stable terminal output.
 * @example compareModelNames({name:"models/a"},{name:"models/b"})
 * @param {{name:string}} left @param {{name:string}} right
 */
export function compareModelNames(left, right) {
  return left.name.localeCompare(right.name);
}

/** Show one model and the locally selected ID without claiming tier eligibility.
 * @example formatGeminiModel({name:"models/gemini-x",displayName:"Gemini X"}, "gemini-x")
 * @param {object} model @param {string} selectedModelId
 */
export function formatGeminiModel(model, selectedModelId) {
  const id = model.name.slice("models/".length);
  const marker =
    id === selectedModelId || model.baseModelId === selectedModelId ? "*" : " ";
  const input = model.inputTokenLimit ?? "?";
  const output = model.outputTokenLimit ?? "?";
  return `${marker} ${id} — ${model.displayName || id} (entrada ${input}, saída ${output})`;
}
