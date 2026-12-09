import {
  invalidSearch,
  searchIdentifier,
  searchKeys,
  searchList,
  searchRecord,
} from "./validation.js";
import { resolveSearchField, TYPE_OPERATORS } from "./schema.js";
import { validateSearchScalar } from "./scalars.js";

/** @type {Readonly<Record<string, string>>} */
const COMPARISONS = Object.freeze({
  eq: "=",
  neq: "<>",
  gt: ">",
  gte: ">=",
  lt: "<",
  lte: "<=",
});

/** Compile a bounded predicate tree into placeholders. @example compileSearchFilter({field:"id",op:"eq",value:1}, state)
 * @param {unknown} input @param {import('./types.js').FilterState} state @param {number} [depth] @returns {string}
 */
export function compileSearchFilter(input, state, depth = 0) {
  if (++state.nodes > 50 || depth > 5)
    invalidSearch("filters", input, "at most 50 nodes and depth 5");
  const node = searchRecord(input, "filters");
  const keys = Object.keys(node);
  if (!keys.length)
    invalidSearch("filters", node, "predicate or nonempty logical group");
  if (keys.length === 1 && ["and", "or", "not"].includes(keys[0]))
    return compileSearchGroup(keys[0], node[keys[0]], state, depth);
  searchKeys(node, ["field", "op", "value"], "predicate");
  const field = resolveSearchField(state.fields, node.field);
  const allowed = state.trusted ? TYPE_OPERATORS[field.type] : field.operators;
  if (typeof node.op !== "string" || !allowed?.includes(node.op))
    invalidSearch("op", node.op, "operator authorized for this field");
  return compileSearchPredicate(field, node.op, node.value, state);
}

/** @param {string} operator @param {unknown} input @param {import('./types.js').FilterState} state @param {number} depth @returns {string} */
function compileSearchGroup(operator, input, state, depth) {
  if (operator === "not")
    return `(NOT ${compileSearchFilter(input, state, depth + 1)})`;
  const children = searchList(input, 50, operator);
  const expressions = children.map((child) =>
    compileSearchFilter(child, state, depth + 1),
  );
  return `(${expressions.join(operator === "and" ? " AND " : " OR ")})`;
}

/** @param {import('./types.js').SearchField} field @param {string} operator @param {unknown} value @param {import('./types.js').FilterState} state @returns {string} */
function compileSearchPredicate(field, operator, value, state) {
  const column = searchIdentifier(field.column);
  if (operator === "isNull") {
    if (typeof value !== "boolean") invalidSearch("isNull", value, "boolean");
    return `${column} IS ${value ? "" : "NOT "}NULL`;
  }
  if (["in", "nin", "between"].includes(operator))
    return compileSearchList(column, field.type, operator, value, state);
  const scalar = validateSearchScalar(value, field.type);
  if (Object.hasOwn(COMPARISONS, operator))
    return `${column} ${COMPARISONS[operator]} ${bindSearchValue(state, scalar)}`;
  return compileAccentSearch(column, String(scalar), operator, state);
}

/** @param {string} column @param {import('./types.js').FieldType} type @param {string} operator @param {unknown} input @param {import('./types.js').FilterState} state @returns {string} */
function compileSearchList(column, type, operator, input, state) {
  const items = searchList(input, operator === "between" ? 2 : 100, operator);
  if (operator === "between" && items.length !== 2)
    invalidSearch(operator, input, "exactly two bounds");
  const placeholders = items.map((item) =>
    bindSearchValue(state, validateSearchScalar(item, type)),
  );
  if (operator === "between")
    return `${column} BETWEEN ${placeholders[0]} AND ${placeholders[1]}`;
  return `${column} ${operator === "in" ? "IN" : "NOT IN"} (${placeholders.join(", ")})`;
}

/** Bind values once in traversal order, without rewriting existing placeholders.
 * @example bindSearchValue(state, "O'Reilly")
 * @param {import('./types.js').FilterState} state @param {import('./types.js').Scalar} value @returns {string}
 */
export function bindSearchValue(state, value) {
  if (state.values.length >= 1000)
    invalidSearch("parameters", value, "at most 1000 bound values");
  state.values.push(value);
  return `$${state.values.length}`;
}

/** Escape after unaccent: dictionary substitutions must never introduce LIKE wildcards.
 * @param {string} column @param {string} value @param {string} operator
 * @param {import('./types.js').FilterState} state @returns {string}
 */
function compileAccentSearch(column, value, operator, state) {
  const parameter = bindSearchValue(state, value);
  const normalized = `public.unaccent(normalize(${parameter}::text, NFC))`;
  const literal = `replace(replace(replace(${normalized}, '!', '!!'), '%', '!%'), '_', '!_')`;
  const prefix = operator === "startsWith" ? "''" : "'%'";
  const suffix = operator === "endsWith" ? "''" : "'%'";
  return `public.unaccent(normalize(${column}::text, NFC)) ILIKE (${prefix} || ${literal} || ${suffix}) ESCAPE '!'`;
}
