import {
  invalidSearch,
  searchIdentifier,
  searchKeys,
  searchList,
  searchRecord,
} from "./validation.js";

const EQUALITY = Object.freeze(["eq", "neq", "in", "nin", "isNull"]);
const ORDERED = Object.freeze([
  ...EQUALITY,
  "gt",
  "gte",
  "lt",
  "lte",
  "between",
]);

/** @type {Readonly<Record<string, readonly string[]>>} */
export const TYPE_OPERATORS = Object.freeze({
  string: Object.freeze([...EQUALITY, "contains", "startsWith", "endsWith"]),
  integer: ORDERED,
  number: ORDERED,
  boolean: Object.freeze(["eq", "neq", "isNull"]),
  uuid: EQUALITY,
  date: ORDERED,
  datetime: ORDERED,
});

/** Snapshot the server policy so later mutations cannot broaden permissions.
 * @example prepareSearchSchema(schema)
 * @param {import('./types.js').SearchSchema} definition @returns {import('./types.js').SearchSchema}
 */
export function prepareSearchSchema(definition) {
  const record = searchRecord(definition, "schema");
  searchKeys(
    record,
    ["table", "fields", "defaultSelect", "primaryKey", "scope"],
    "schema",
  );
  if (typeof record.scope !== "function")
    invalidSearch("scope", record.scope, "server authorization function");
  quoteSearchTable(record.table);
  const fields = prepareSearchFields(record.fields);
  const defaultSelect = prepareDefaultSelection(record.defaultSelect, fields);
  resolveSearchField(fields, record.primaryKey, "sortable");
  return Object.freeze({ ...definition, fields, defaultSelect });
}

/** @param {unknown} input @param {Record<string, import('./types.js').SearchField>} fields @returns {readonly string[]} */
function prepareDefaultSelection(input, fields) {
  const defaults = searchList(input, 30, "defaultSelect");
  defaults.forEach((name) => resolveSearchField(fields, name, "selectable"));
  if (new Set(defaults).size !== defaults.length)
    invalidSearch("defaultSelect", defaults, "unique field names");
  return Object.freeze(/** @type {string[]} */ ([...defaults]));
}

/** @param {unknown} input @returns {Record<string, import('./types.js').SearchField>} */
function prepareSearchFields(input) {
  const entries = Object.entries(searchRecord(input, "fields"));
  if (!entries.length || entries.length > 100)
    invalidSearch("fields", input, "1..100 fields");
  return Object.freeze(
    Object.fromEntries(
      entries.map(([name, field]) => [name, prepareSearchField(name, field)]),
    ),
  );
}

/** @param {string} name @param {unknown} input @returns {import('./types.js').SearchField} */
function prepareSearchField(name, input) {
  searchIdentifier(name);
  const field = searchRecord(input, "field");
  searchKeys(
    field,
    ["column", "type", "operators", "selectable", "sortable"],
    "field",
  );
  searchIdentifier(field.column);
  const type = validateFieldPolicy(field);
  const operators = prepareFieldOperators(field.operators, type);
  return Object.freeze(
    /** @type {import('./types.js').SearchField} */ ({ ...field, operators }),
  );
}

/** @param {Record<string, unknown>} field @returns {import('./types.js').FieldType} */
function validateFieldPolicy(field) {
  if (
    typeof field.type !== "string" ||
    !Object.hasOwn(TYPE_OPERATORS, field.type)
  )
    invalidSearch(
      "field.type",
      field.type,
      "string, integer, number, boolean, uuid, date or datetime",
    );
  for (const flag of ["selectable", "sortable"])
    if (field[flag] !== undefined && typeof field[flag] !== "boolean")
      invalidSearch(flag, field[flag], "boolean");
  return /** @type {import('./types.js').FieldType} */ (field.type);
}

/** @param {unknown} input @param {import('./types.js').FieldType} type @returns {readonly string[]} */
function prepareFieldOperators(input, type) {
  if (input === undefined || (Array.isArray(input) && input.length === 0))
    return Object.freeze([]);
  const operators = searchList(input, 12, "operators");
  if (
    operators.some(
      (op) => typeof op !== "string" || !TYPE_OPERATORS[type].includes(op),
    )
  )
    invalidSearch(
      "operators",
      operators,
      "operators supported by the field type",
    );
  return Object.freeze(/** @type {string[]} */ ([...operators]));
}

/** Resolve public names only through the server allowlist. @example resolveSearchField(fields, "name", "selectable")
 * @param {Record<string, import('./types.js').SearchField>} fields @param {unknown} name
 * @param {'selectable'|'sortable'|undefined} [permission] @returns {import('./types.js').SearchField}
 */
export function resolveSearchField(fields, name, permission) {
  if (typeof name !== "string" || !Object.hasOwn(fields, name))
    invalidSearch("field", name, "registered public field name");
  const field = fields[name];
  if (permission && field[permission] !== true)
    invalidSearch("field", name, `field explicitly marked ${permission}`);
  return field;
}

/** Permit an optional schema, with no expressions or joins. @example quoteSearchTable("public.users")
 * @param {unknown} table @returns {string}
 */
export function quoteSearchTable(table) {
  if (typeof table !== "string")
    invalidSearch("table", table, "table or schema.table");
  const parts = table.split(".");
  if (parts.length > 2) invalidSearch("table", table, "table or schema.table");
  return parts.map(searchIdentifier).join(".");
}
