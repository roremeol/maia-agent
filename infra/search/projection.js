import {
  invalidSearch,
  searchIdentifier,
  searchInteger,
  searchKeys,
  searchList,
  searchRecord,
} from "./validation.js";
import { resolveSearchField } from "./schema.js";

/** Select only explicitly exposed columns, preserving public aliases.
 * @example compileSearchSelection(["id"], schema)
 * @param {unknown} input @param {import('./types.js').SearchSchema} schema @returns {string}
 */
export function compileSearchSelection(input, schema) {
  const names = searchList(
    input === undefined ? schema.defaultSelect : input,
    30,
    "select",
  );
  if (new Set(names).size !== names.length)
    invalidSearch("select", input, "unique field names");
  return names
    .map((name) => {
      const field = resolveSearchField(schema.fields, name, "selectable");
      return `${searchIdentifier(field.column)} AS ${searchIdentifier(name)}`;
    })
    .join(", ");
}

/** Add the server-declared unique key as a deterministic pagination tiebreaker.
 * @example compileSearchOrder(undefined, schema)
 * @param {unknown} input @param {import('./types.js').SearchSchema} schema @returns {string}
 */
export function compileSearchOrder(input, schema) {
  const entries = input === undefined ? [] : searchList(input, 5, "sort");
  const names = new Set();
  const clauses = entries.map((entry) =>
    compileSearchSortEntry(entry, schema, names),
  );
  if (!names.has(schema.primaryKey))
    clauses.push(
      `${searchIdentifier(schema.fields[schema.primaryKey].column)} ASC`,
    );
  return clauses.join(", ");
}

/** @param {unknown} entry @param {import('./types.js').SearchSchema} schema @param {Set<string>} names @returns {string} */
function compileSearchSortEntry(entry, schema, names) {
  const sort = searchRecord(entry, "sort item");
  searchKeys(sort, ["field", "direction"], "sort item");
  const field = resolveSearchField(schema.fields, sort.field, "sortable");
  const name = /** @type {string} */ (sort.field);
  if (names.has(name)) invalidSearch("sort", entry, "unique sort fields");
  names.add(name);
  const direction = sort.direction === undefined ? "asc" : sort.direction;
  if (direction !== "asc" && direction !== "desc")
    invalidSearch("direction", direction, "asc or desc");
  return `${searchIdentifier(field.column)} ${direction === "asc" ? "ASC" : "DESC"}`;
}

/** Limit both output and offset cost. @example searchPagination({page: 2, limit: 25})
 * @param {Record<string, unknown>} input @returns {{limit: number, offset: number}}
 */
export function searchPagination(input) {
  const limit = searchInteger(
    input.limit === undefined ? 25 : input.limit,
    100,
    "limit",
  );
  const page = searchInteger(
    input.page === undefined ? 1 : input.page,
    10001,
    "page",
  );
  const offset = (page - 1) * limit;
  if (offset > 10000)
    invalidSearch("page", page, "page producing offset <= 10000");
  return { limit, offset };
}
