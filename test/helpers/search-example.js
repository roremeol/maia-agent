import { createSearch } from "../../infra/query-parameters.js";
import { ValidationError } from "../../infra/errors.js";

/** @returns {import('../../infra/search/types.js').SearchSchema} */
export function exampleSchema() {
  return {
    table: "public.customers",
    primaryKey: "id",
    defaultSelect: ["id", "name"],
    scope: (context) => ({
      field: "tenant",
      op: "eq",
      value: context,
    }),
    fields: {
      id: {
        column: "id",
        type: "integer",
        selectable: true,
        sortable: true,
        operators: ["eq", "in", "nin", "gt", "gte", "lt", "lte", "between"],
      },
      name: {
        column: "full_name",
        type: "string",
        selectable: true,
        sortable: true,
        operators: [
          "eq",
          "neq",
          "contains",
          "startsWith",
          "endsWith",
          "isNull",
        ],
      },
      active: {
        column: "active",
        type: "boolean",
        selectable: true,
        operators: ["eq", "neq"],
      },
      score: {
        column: "score",
        type: "number",
        operators: ["eq"],
      },
      birthday: {
        column: "birthday",
        type: "date",
        operators: ["eq", "between"],
      },
      created: {
        column: "created_at",
        type: "datetime",
        operators: ["eq"],
      },
      reference: {
        column: "reference",
        type: "uuid",
        operators: ["eq"],
      },
      tenant: {
        column: "tenant_id",
        type: "integer",
      },
    },
  };
}

/** @param {unknown} [input] @returns {import('../../infra/search/types.js').SearchQuery} */
export function buildExample(input = {}) {
  return createSearch(exampleSchema()).build(input, 7);
}

/** @param {unknown} input @returns {void} */
export function rejectsSearch(input) {
  try {
    buildExample(input);
    throw new Error("Expected search validation to fail");
  } catch (error) {
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.statusCode).toBe(400);
  }
}
