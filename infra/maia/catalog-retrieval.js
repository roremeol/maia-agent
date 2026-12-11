import { ageFromMessage } from "./maia-locale.js";

const QUERY_STOPWORDS = new Set([
  "a",
  "de",
  "do",
  "da",
  "e",
  "o",
  "os",
  "um",
  "uma",
  "para",
  "meu",
  "minha",
  "quero",
  "preciso",
  "livro",
  "livros",
  "sobre",
  "anos",
  "ano",
  "the",
  "for",
  "and",
  "my",
  "want",
  "need",
  "book",
  "books",
  "about",
  "old",
  "years",
  "year",
]);

const TOPIC_ALIASES = Object.freeze({
  animais: "animals",
  bichos: "animals",
  bicho: "animals",
  animal: "animals",
});
const TOPIC_TERMS = Object.freeze({
  animals: ["animais", "animal", "bichos", "bicho", "animals"],
});

/** Rank normalized products and expose only evidence needed for a reply.
 * @example searchCatalogProducts([{id:"1",title:"Um Gorila",description:"3 anos"}], "3 anos")
 * @param {{id:string,title:string,description?:string,isbn?:string}[]} products @param {string} query
 */
export function searchCatalogProducts(products, query) {
  return products
    .map((item) => ({ item, score: scoreCatalogCandidate(item, query) }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 5)
    .map(({ item }) => publicCatalogProduct(item, query));
}

function publicCatalogProduct(item, query) {
  return {
    id: item.id,
    title: item.title,
    ...(item.isbn ? { isbn: item.isbn } : {}),
    ...(item.description
      ? { evidence: catalogEvidence(item.description, query) }
      : {}),
  };
}

/** Normalize a free-text query without assuming structured catalog fields.
 * @example catalogTokens("livro para criança de 3 anos")
 * @param {string} value
 */
export function catalogTokens(value) {
  return foldCatalogText(value)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length > 1 && !QUERY_STOPWORDS.has(token))
    .map((token) => TOPIC_ALIASES[token] || token);
}

/** Score title and free-form description; age evidence stays in the prose.
 * @example scoreCatalogCandidate({title:"Um Gorila",description:"A partir de 3 anos."}, "3 anos")
 * @param {{title:string,description?:string}} item @param {string} query
 */
export function scoreCatalogCandidate(item, query) {
  if (/^(cat[aá]logo|todos|livros?|catalog|all|books?)$/i.test(query.trim()))
    return 1;
  const tokens = catalogTokens(query);
  const title = foldCatalogText(item.title);
  const description = foldCatalogText(item.description || "");
  const tokenScore = tokens.reduce(
    (sum, token) =>
      sum +
      (catalogTermIndex(title, token) >= 0 ? 4 : 0) +
      (catalogTermIndex(description, token) >= 0 ? 1 : 0),
    0,
  );
  const age = ageFromMessage(query);
  if (!Number.isInteger(age)) return tokenScore;
  const suitability = catalogAgeSuitability(description, age);
  if (suitability === "outside") return 0;
  return tokenScore + (suitability === "unknown" ? 0 : 8);
}

/** Interpret explicit minimum, range or exact age evidence without equating all ages.
 * @example catalogAgeSuitability("A partir de 3 anos", 6)
 * @param {string} description @param {number} age
 */
export function catalogAgeSuitability(description, age) {
  const folded = foldCatalogText(description);
  const range = folded.match(
    /\b(\d{1,2})\s*(?:a|ate|to|-)\s*(\d{1,2})\s*(?:anos?|years?)\b/,
  );
  if (range)
    return age >= Number(range[1]) && age <= Number(range[2])
      ? "range"
      : "outside";
  const minimum = folded.match(
    /\b(?:a partir de|from age)\s*(\d{1,2})\b|\bages?\s*(\d{1,2})\s*\+|\b(\d{1,2})\s*\+\s*(?:anos?|years?)\b/,
  );
  if (minimum)
    return age >= Number(minimum[1] || minimum[2] || minimum[3])
      ? "minimum"
      : "outside";
  const exact = ageFromMessage(folded);
  if (Number.isInteger(exact)) return exact === age ? "exact" : "outside";
  return "unknown";
}

/** Select short evidence passages, including relevant text near the end of long descriptions.
 * @example catalogEvidence("História longa. Indicado a partir de 3 anos.", "3 anos")
 * @param {string} description @param {string} query
 */
export function catalogEvidence(description, query) {
  const compact = description.replace(/\s+/g, " ").trim();
  if (compact.length <= 600) return compact;
  const sentences = compact.match(/[^.!?]+[.!?]?/g) || [];
  const tokens = catalogTokens(query);
  const age = ageFromMessage(query);
  const ranked = sentences
    .map((sentence, index) => ({
      sentence: sentence.trim(),
      index,
      score: evidenceSentenceScore(sentence, tokens, age),
    }))
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, 2)
    .sort((left, right) => left.index - right.index);
  return ranked
    .map(({ sentence }) => passageAroundQuery(sentence, query))
    .join(" ")
    .slice(0, 600);
}

function evidenceSentenceScore(sentence, tokens, age) {
  const folded = foldCatalogText(sentence);
  const tokenScore = tokens.filter(
    (token) => catalogTermIndex(folded, token) >= 0,
  ).length;
  return (
    tokenScore +
    (Number.isInteger(age) &&
    !["unknown", "outside"].includes(catalogAgeSuitability(sentence, age))
      ? 10
      : 0)
  );
}

function passageAroundQuery(sentence, query) {
  if (sentence.length <= 300) return sentence;
  const folded = foldCatalogText(sentence);
  const age = ageFromMessage(query);
  const ageIndex = Number.isInteger(age)
    ? folded.search(catalogAgePattern(age))
    : -1;
  const evidenceAgeIndex =
    ageIndex >= 0
      ? ageIndex
      : folded.search(/\b\d{1,2}\s*(?:\+|anos?|years?)\b|\bage\s*\d{1,2}\b/);
  const tokenIndex =
    catalogTokens(query)
      .map((token) => catalogTermIndex(folded, token))
      .find((index) => index >= 0) ?? 0;
  const start = Math.max(
    0,
    (evidenceAgeIndex >= 0 ? evidenceAgeIndex : tokenIndex) - 150,
  );
  return sentence.slice(start, start + 300);
}

function catalogAgePattern(age) {
  return new RegExp(
    `\\b(?:${age}[\\s-]*(?:\\+\\s*)?(?:anos?|years?(?:[\\s-]+old)?)|age\\s*${age})\\b`,
    "i",
  );
}

function catalogTermIndex(text, token) {
  const positions = (TOPIC_TERMS[token] || [token])
    .map((term) => text.indexOf(term))
    .filter((position) => position >= 0);
  return positions.length ? Math.min(...positions) : -1;
}

/** Fold case and accents for Unicode lexical retrieval.
 * @example foldCatalogText("Histórias")
 * @param {string} value
 */
export function foldCatalogText(value) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}
