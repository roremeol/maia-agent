import { foldCatalogText } from "./catalog-retrieval.js";
import { ageFromMessage } from "./maia-locale.js";

const INTEREST_ALIASES = Object.freeze({
  animals: ["animais", "animal", "bichos", "bicho", "animals"],
  songs: ["cantigas", "songs", "rhymes"],
  numbers: ["números", "numbers"],
  activities: ["atividades", "activities"],
  adventure: ["aventura", "adventure"],
  poetry: ["poesia", "poetry"],
});
const INTERESTS = Object.keys(INTEREST_ALIASES);

/** Start a minimal session memory with no personal transcript.
 * @example createSessionContext()
 */
export function createSessionContext(actor = {}) {
  return {
    tenantId: actor.tenantId || null,
    actorId: actor.id || null,
    ageYears: null,
    interests: [],
    selectedProduct: null,
  };
}

/** Keep only explicit age, bounded interests and a catalog-verified selection.
 * @example updateSessionContext(createSessionContext(), "3 anos", [])
 * @param {object} current @param {string} message @param {object[]} toolResults
 */
export function updateSessionContext(current, message, toolResults = []) {
  const age = ageFromMessage(message);
  const ageYears = age >= 0 && age <= 99 ? age : current.ageYears;
  const rejected = rejectedInterests(message);
  const interests = [
    ...new Set([
      ...current.interests.filter((interest) => !rejected.includes(interest)),
      ...mentionedInterests(message, rejected),
    ]),
  ].slice(-4);
  const selection = selectedCatalogProduct(message, toolResults);
  return {
    tenantId: current.tenantId,
    actorId: current.actorId,
    ageYears,
    interests,
    selectedProduct: selection || current.selectedProduct,
  };
}

/** Retain only age and catalog identifiers that a model needs.
 * @example publicSessionContext({ageYears:3,interests:["animais"],selectedProduct:null})
 * @param {object} current
 */
export function publicSessionContext(current) {
  return {
    ageYears: Number.isInteger(current.ageYears) ? current.ageYears : null,
    interests: current.interests
      .filter((interest) => INTERESTS.includes(interest))
      .slice(-4),
    selectedProduct: current.selectedProduct
      ? {
          id: String(current.selectedProduct.id),
          title: String(current.selectedProduct.title),
          ...(current.selectedProduct.isbn
            ? { isbn: String(current.selectedProduct.isbn) }
            : {}),
        }
      : null,
  };
}

function mentionedInterests(message, rejected) {
  const folded = foldCatalogText(message);
  return INTERESTS.filter(
    (interest) =>
      INTEREST_ALIASES[interest].some((alias) =>
        new RegExp(`\\b${foldCatalogText(alias)}\\b`).test(folded),
      ) && !rejected.includes(interest),
  );
}

function rejectedInterests(message) {
  const folded = foldCatalogText(message);
  return INTERESTS.filter((interest) => {
    const index = INTEREST_ALIASES[interest]
      .map((alias) => folded.indexOf(foldCatalogText(alias)))
      .find((position) => position >= 0);
    if (index === undefined) return false;
    const prefix = folded.slice(Math.max(0, index - 30), index);
    return /(?:nao gosta de|nao curte|nao prefere|sem|evitar|odeia|doesn't like|does not like|not into|without|avoid)\s*$/.test(
      prefix,
    );
  });
}

function selectedCatalogProduct(message, toolResults) {
  const folded = foldCatalogText(message);
  const products = toolResults
    .filter(({ name }) => name === "catalog.search")
    .flatMap(({ result }) => result);
  const selected = products.find((item) =>
    folded.includes(foldCatalogText(item.title)),
  );
  return selected
    ? { id: selected.id, title: selected.title, isbn: selected.isbn }
    : null;
}
