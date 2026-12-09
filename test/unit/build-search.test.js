import { buildSearch, createSearch } from "../../infra/query-parameters.js";
import { ValidationError } from "../../infra/errors.js";

/** @param {object} [overrides] @returns {import('../../infra/search/types.js').DirectSearch} */
function directOptions(overrides = {}) {
  return {
    table: "customers",
    fields: {
      id: "integer",
      name: "string",
      active: "boolean",
    },
    scope: {
      tenant_id: "tenant-a",
    },
    ...overrides,
  };
}
test("shorthand exposes declared fields, applies defaults and binds private scope", () => {
  const query = buildSearch(directOptions());
  expect(query.text).toMatch(
    /^SELECT "id" AS "id", "name" AS "name", "active" AS "active" FROM "customers"/,
  );
  expect(query.text).toMatch(/WHERE \(\("tenant_id" = \$1\)\) AND \(TRUE\)/);
  expect(query.text).toMatch(/ORDER BY "id" ASC LIMIT \$2 OFFSET \$3/);
  expect(query.values).toEqual(["tenant-a", 25, 0]);
});
test("OR cannot bypass scope; text search retains accent normalization", () => {
  const input = {
    filters: {
      or: [
        {
          field: "name",
          op: "contains",
          value: "João'; --",
        },
        {
          field: "active",
          op: "eq",
          value: false,
        },
      ],
    },
    select: ["name"],
    sort: [
      {
        field: "name",
        direction: "desc",
      },
    ],
  };
  const query = buildSearch(
    directOptions({
      input,
    }),
  );
  expect(query.text).toMatch(/WHERE \(\("tenant_id" = \$1\)\) AND/);
  expect(query.text).toMatch(/public.unaccent\(normalize\(\$2::text, NFC\)\)/);
  expect(query.values).toEqual(["tenant-a", "João'; --", false, 25, 0]);
});
for (const input of [
  {
    select: ["tenant_id"],
  },
  {
    select: ["_scope_0"],
  },
  {
    sort: [
      {
        field: "_scope_0",
      },
    ],
  },
  {
    filters: {
      field: "_scope_0",
      op: "eq",
      value: "tenant-b",
    },
  },
  {
    scope: {},
  },
  {
    table: "secrets",
  },
  {
    fields: {
      password: "string",
    },
  },
  {
    sort: "name; DROP TABLE customers",
  },
])
  test(`reject client attempts to broaden policy: ${JSON.stringify(input)}`, () => {
    expect(() =>
      buildSearch(
        directOptions({
          input,
        }),
      ),
    ).toThrow(ValidationError);
  });
test("scope is mandatory; only explicit empty scope means public", () => {
  for (const scope of [
    undefined,
    null,
    [],
    {
      tenant_id: undefined,
    },
    {
      tenant_id: null,
    },
    {
      tenant_id: {},
    },
    {
      tenant_id: [1],
    },
  ])
    expect(() =>
      buildSearch(
        directOptions({
          scope,
        }),
      ),
    ).toThrow(ValidationError);
  expect(
    buildSearch(
      directOptions({
        scope: {},
      }),
    ).values,
  ).toEqual([25, 0]);
});
test("scope equalities preserve false and zero, and do not expose hidden fields", () => {
  const query = buildSearch(
    directOptions({
      scope: {
        tenant_id: 0,
        deleted: false,
      },
    }),
  );
  expect(query.values).toEqual([0, false, 25, 0]);
  expect(query.text).toMatch(/"tenant_id" = \$1 AND "deleted" = \$2/);
});
test("advanced field options restrict selection, sorting and filtering", () => {
  const fields = {
    id: "integer",
    name: {
      type: "string",
      column: "full_name",
      sortable: false,
      operators: ["eq"],
    },
    internal: {
      type: "string",
      selectable: false,
      sortable: false,
      operators: [],
    },
  };
  const query = buildSearch(
    directOptions({
      fields,
    }),
  );
  expect(query.text).toMatch(
    /^SELECT "id" AS "id", "full_name" AS "name" FROM/,
  );
  for (const input of [
    {
      select: ["internal"],
    },
    {
      sort: [
        {
          field: "name",
        },
      ],
    },
    {
      filters: {
        field: "name",
        op: "contains",
        value: "a",
      },
    },
    {
      filters: {
        field: "internal",
        op: "eq",
        value: "a",
      },
    },
  ])
    expect(() =>
      buildSearch(
        directOptions({
          fields,
          input,
        }),
      ),
    ).toThrow(ValidationError);
});
test("custom key, selection and JSON input work without a factory", () => {
  const query = buildSearch(
    directOptions({
      fields: {
        code: "uuid",
        name: "string",
      },
      primaryKey: "code",
      defaultSelect: ["name"],
      input: '{"limit":5}',
    }),
  );
  expect(query.text).toMatch(/^SELECT "name" AS "name" FROM/);
  expect(query.text).toMatch(/ORDER BY "code" ASC/);
  expect(query.values).toEqual(["tenant-a", 5, 0]);
});
test("scope aliases cannot collide with declared public field names", () => {
  const query = buildSearch(
    directOptions({
      fields: {
        id: "integer",
        _scope_0: "string",
      },
      input: {
        filters: {
          field: "_scope_0",
          op: "eq",
          value: "public-value",
        },
      },
    }),
  );
  expect(query.text).toMatch(/"tenant_id" = \$1/);
  expect(query.text).toMatch(/"_scope_0" = \$2/);
  expect(query.values).toEqual(["tenant-a", "public-value", 25, 0]);
});
for (const overrides of [
  {
    fields: {},
  },
  {
    fields: {
      id: "raw",
    },
  },
  {
    fields: {
      id: {
        type: "constructor",
      },
    },
  },
  {
    fields: {
      id: {
        type: "integer",
        sql: "id",
      },
    },
  },
  {
    fields: {
      "id; DROP TABLE x": "integer",
    },
  },
  {
    scope: {
      "tenant_id OR TRUE": 1,
    },
  },
  {
    table: "customers; DROP TABLE x",
  },
  {
    primaryKey: null,
  },
  {
    defaultSelect: null,
  },
  {
    unknown: true,
  },
  {
    input: null,
  },
])
  test(`reject invalid server configuration: ${JSON.stringify(overrides)}`, () => {
    expect(() => buildSearch(directOptions(overrides))).toThrow(
      ValidationError,
    );
  });
test("consecutive calls do not mutate fields or reuse tenant values", () => {
  const options = directOptions();
  buildSearch(options);
  expect(Object.keys(options.fields)).toEqual(["id", "name", "active"]);
  expect(
    buildSearch({
      ...options,
      scope: {
        tenant_id: "tenant-b",
      },
    }).values,
  ).toEqual(["tenant-b", 25, 0]);
});
test("the explicit factory remains available for existing integrations", () => {
  const search = createSearch({
    table: "customers",
    fields: {
      id: {
        column: "id",
        type: "integer",
        selectable: true,
        sortable: true,
      },
    },
    primaryKey: "id",
    defaultSelect: ["id"],
    scope: () => ({}),
  });
  expect(search.build().values).toEqual([25, 0]);
});
