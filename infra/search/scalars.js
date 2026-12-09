import { invalidSearch } from "./validation.js";

/** Validate typed values before the driver can perform coercion. @example validateSearchScalar(0, "integer")
 * @param {unknown} value @param {import('./types.js').FieldType} type @returns {import('./types.js').Scalar} */
export function validateSearchScalar(value, type) {
  if (type === "boolean" && typeof value === "boolean") return value;
  if (
    type === "integer" &&
    typeof value === "number" &&
    Number.isSafeInteger(value)
  )
    return value;
  if (type === "number" && typeof value === "number" && Number.isFinite(value))
    return value;
  return validateTextScalar(value, type);
}

/** @param {unknown} value @param {import('./types.js').FieldType} type @returns {string} */
function validateTextScalar(value, type) {
  if (typeof value !== "string" || value.length > 1000 || value.includes("\0"))
    invalidSearch("value", value, `${type} (strings <= 1000 chars, no NUL)`);
  if (type === "string") return value;
  if (
    type === "uuid" &&
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)
  )
    return value;
  if (type === "date" && validSearchDate(value)) return value;
  if (type === "datetime" && validSearchDatetime(value)) return value;
  invalidSearch(
    "value",
    value,
    `${type} without type coercion (date: YYYY-MM-DD; datetime: ISO UTC)`,
  );
}

/** @param {string} value @returns {boolean} */
function validSearchDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000"))
    return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

/** @param {string} value @returns {boolean} */
function validSearchDatetime(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value))
    return false;
  if (!validSearchDate(value.slice(0, 10))) return false;
  const date = new Date(value);
  const normalized = value.length === 20 ? value.replace("Z", ".000Z") : value;
  return Number.isFinite(date.getTime()) && date.toISOString() === normalized;
}
