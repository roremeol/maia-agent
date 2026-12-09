import { prepareSearchSchema, quoteSearchTable } from "./search/schema.js";
import { bindSearchValue, compileSearchFilter } from "./search/filters.js";
import {
  compileSearchOrder,
  compileSearchSelection,
  searchPagination,
} from "./search/projection.js";
import { readSearchInput, searchKeys } from "./search/validation.js";
import { prepareDirectSearch } from "./search/direct.js";

/** Build a read query with server-owned fields and equality scope.
 * @example database.query(buildSearch({table: "users", fields: {id: "integer"}, scope: {}, input: {limit: 10}}))
 * @param {import('./search/types.js').DirectSearch} options @returns {import('./search/types.js').SearchQuery}
 */
export function buildSearch(options) {
  const schema = prepareSearchSchema(prepareDirectSearch(options));
  return buildSearchQuery(
    schema,
    options.input === undefined ? {} : options.input,
    undefined,
  );
}

/**
 * Create a server-owned read policy; scope must derive authorization from trusted context.
 * @example const search = createSearch(schema); await database.query(search.build(request.body, request.context));
 * @param {import('./search/types.js').SearchSchema} definition
 * @returns {{build: (input?: unknown, context?: unknown) => import('./search/types.js').SearchQuery}}
 */
export function createSearch(definition) {
  const schema = prepareSearchSchema(definition);
  return Object.freeze({
    build: (input = {}, context) => buildSearchQuery(schema, input, context),
  });
}

/** @param {import('./search/types.js').SearchSchema} schema @param {unknown} input @param {unknown} context @returns {import('./search/types.js').SearchQuery} */
function buildSearchQuery(schema, input, context) {
  const search = readSearchInput(input);
  searchKeys(search, ["select", "filters", "sort", "page", "limit"], "search");
  const selection = compileSearchSelection(search.select, schema);
  const order = compileSearchOrder(search.sort, schema);
  const { limit, offset } = searchPagination(search);
  /** @type {import('./search/types.js').FilterState} */
  const state = { fields: schema.fields, values: [], nodes: 0, trusted: true };
  const where = compileSearchWhere(schema, search, context, state);
  const text = `SELECT ${selection} FROM ${quoteSearchTable(schema.table)} WHERE ${where} ORDER BY ${order} LIMIT ${bindSearchValue(state, limit)} OFFSET ${bindSearchValue(state, offset)}`;
  return { text, values: state.values };
}

/** @param {import('./search/types.js').SearchSchema} schema @param {Record<string, unknown>} search @param {unknown} context @param {import('./search/types.js').FilterState} state @returns {string} */
function compileSearchWhere(schema, search, context, state) {
  const scope = readSearchInput(schema.scope(context));
  const scopeSql = Object.keys(scope).length
    ? compileSearchFilter(scope, state)
    : "TRUE";
  state.trusted = false;
  const clientSql =
    search.filters === undefined
      ? "TRUE"
      : compileSearchFilter(search.filters, state);
  return `(${scopeSql}) AND (${clientSql})`;
}

export default Object.freeze({ buildSearch, createSearch });
