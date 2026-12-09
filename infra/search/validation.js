import { ValidationError } from "../errors.js";

/** Report shape errors without echoing potentially sensitive filter values.
 * @example invalidSearch("limit", 101, "integer between 1 and 100")
 * @param {string} path @param {unknown} value @param {string} expected @returns {never}
 */
export function invalidSearch(path, value, expected) {
  const shape =
    value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
  throw new ValidationError({
    message: `${path}: received ${shape}; expected ${expected}.`,
    cause: undefined,
    action: "Revise o formato e as permissões da busca.",
  });
}

/** Accept only plain records at grammar boundaries. @example searchRecord({}, "filters")
 * @param {unknown} value @param {string} path @returns {Record<string, unknown>}
 */
export function searchRecord(value, path) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    invalidSearch(path, value, "plain object");
  if (![Object.prototype, null].includes(Object.getPrototypeOf(value)))
    invalidSearch(path, value, "plain object");
  return /** @type {Record<string, unknown>} */ (value);
}

/** Reject misspelled and unsupported options instead of silently ignoring them.
 * @example searchKeys({limit: 10}, ["limit"], "search")
 * @param {Record<string, unknown>} record @param {string[]} allowed @param {string} path @returns {void}
 */
export function searchKeys(record, allowed, path) {
  if (Object.keys(record).some((key) => !allowed.includes(key)))
    invalidSearch(path, record, `only keys: ${allowed.join(", ")}`);
}

/** Bound collections before iterating. @example searchList(["id"], 30, "select")
 * @param {unknown} value @param {number} max @param {string} path @returns {unknown[]}
 */
export function searchList(value, max, path) {
  if (!Array.isArray(value) || value.length < 1 || value.length > max)
    invalidSearch(path, value, `array with 1..${max} items`);
  return value;
}

/** Quote a restricted identifier, never a SQL expression. @example searchIdentifier("users")
 * @param {unknown} value @returns {string}
 */
export function searchIdentifier(value) {
  if (typeof value !== "string" || !/^[A-Za-z_][A-Za-z0-9_]{0,62}$/.test(value))
    invalidSearch(
      "identifier",
      value,
      "ASCII SQL identifier of 1..63 characters",
    );
  if (["__proto__", "prototype", "constructor"].includes(value))
    invalidSearch("identifier", value, "non-reserved identifier");
  return `"${value}"`;
}

/** Bound pagination without coercing strings or fractions. @example searchInteger(25, 100, "limit")
 * @param {unknown} value @param {number} max @param {string} path @returns {number}
 */
export function searchInteger(value, max, path) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > max
  )
    invalidSearch(path, value, `integer between 1 and ${max}`);
  return value;
}

/** Parse a single JSON document; HTTP frameworks already decode URL escapes.
 * @example readSearchInput('{"limit":10}')
 * @param {unknown} input @returns {Record<string, unknown>}
 */
export function readSearchInput(input) {
  if (typeof input === "string") {
    if (input.length > 16384)
      invalidSearch("search", input, "JSON up to 16 KiB");
    try {
      input = JSON.parse(input);
    } catch {
      invalidSearch("search", input, "valid JSON object");
    }
  }
  inspectSearchTree(input, 0, { count: 0 });
  if (new TextEncoder().encode(JSON.stringify(input)).length > 16384)
    invalidSearch("search", input, "JSON up to 16 KiB");
  return searchRecord(input, "search");
}

/** @param {unknown} value @param {number} depth @param {{count: number}} budget @returns {void} */
function inspectSearchTree(value, depth, budget) {
  if (++budget.count > 2048 || depth > 12)
    invalidSearch(
      "search",
      value,
      "bounded JSON tree (depth <= 12, nodes <= 2048)",
    );
  if (typeof value === "string" && value.length <= 16384) return;
  if (value === null || typeof value === "boolean") return;
  if (typeof value === "number" && Number.isFinite(value)) return;
  const entries = Array.isArray(value)
    ? value
    : Object.values(searchRecord(value, "search"));
  if (entries.length > 2048)
    invalidSearch("search", value, "at most 2048 entries");
  entries.forEach((entry) => inspectSearchTree(entry, depth + 1, budget));
}
