import { TYPE_OPERATORS } from "./schema.js";
import {
  invalidSearch,
  readSearchInput,
  searchIdentifier,
  searchKeys,
  searchRecord,
} from "./validation.js";
import { validateSearchScalar } from "./scalars.js";

/** Adapt shorthand policies to the same compiler used by explicit schemas.
 * @example prepareDirectSearch({table: "users", fields: {id: "integer"}, scope: {}})
 * @param {import('./types.js').DirectSearch} options @returns {import('./types.js').SearchSchema}
 */
export function prepareDirectSearch(options) {
  const record = readDirectOptions(options);
  const fields = expandDirectFields(record.fields);
  const defaultSelect =
    options.defaultSelect === undefined
      ? Object.keys(fields).filter((name) => fields[name].selectable)
      : options.defaultSelect;
  const scope = attachDirectScope(record.scope, fields);
  return {
    table: options.table,
    fields,
    defaultSelect,
    primaryKey: options.primaryKey === undefined ? "id" : options.primaryKey,
    scope: () => scope,
  };
}

/** @param {unknown} input @returns {Record<string, unknown>} */
function readDirectOptions(input) {
  const record = searchRecord(input, "options");
  searchKeys(
    record,
    ["table", "fields", "scope", "input", "primaryKey", "defaultSelect"],
    "options",
  );
  return record;
}

/** @param {unknown} input @returns {Record<string, import('./types.js').SearchField>} */
function expandDirectFields(input) {
  const entries = Object.entries(searchRecord(input, "fields"));
  if (!entries.length || entries.length > 100)
    invalidSearch("fields", input, "1..100 fields");
  return Object.fromEntries(
    entries.map(([name, field]) => [name, expandDirectField(name, field)]),
  );
}

/** @param {string} name @param {unknown} input @returns {import('./types.js').SearchField} */
function expandDirectField(name, input) {
  searchIdentifier(name);
  const field = readDirectField(input);
  const type = /** @type {string} */ (field.type);
  return /** @type {import('./types.js').SearchField} */ ({
    column: name,
    selectable: true,
    sortable: true,
    operators: TYPE_OPERATORS[type],
    ...field,
  });
}

/** @param {unknown} input @returns {Record<string, unknown>} */
function readDirectField(input) {
  const field =
    typeof input === "string" ? { type: input } : searchRecord(input, "field");
  searchKeys(
    field,
    ["column", "type", "operators", "selectable", "sortable"],
    "field",
  );
  if (
    typeof field.type !== "string" ||
    !Object.hasOwn(TYPE_OPERATORS, field.type)
  )
    invalidSearch("type", field.type, "supported field type");
  return field;
}

/** Scope columns stay inaccessible even when absent from the public fields.
 * @param {unknown} input @param {Record<string, import('./types.js').SearchField>} fields @returns {object}
 */
function attachDirectScope(input, fields) {
  const entries = Object.entries(readSearchInput(input));
  if (!entries.length) return {};
  const predicates = entries.map(([column, value], index) => {
    searchIdentifier(column);
    const type = directScopeType(value);
    validateSearchScalar(value, type);
    let alias = `_scope_${index}`;
    while (Object.hasOwn(fields, alias)) alias += "_";
    fields[alias] = { column, type };
    return { field: alias, op: "eq", value };
  });
  return { and: predicates };
}

/** @param {unknown} value @returns {import('./types.js').FieldType} */
function directScopeType(value) {
  if (typeof value === "string") return "string";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return "number";
  return invalidSearch(
    "scope",
    value,
    "non-null string, number or boolean equality values",
  );
}
