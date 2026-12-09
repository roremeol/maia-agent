import { createSearch } from "../../infra/query-parameters.js";
import { ValidationError } from "../../infra/errors.js";
import {
  exampleSchema,
  buildExample,
  rejectsSearch,
} from "../helpers/search-example.js";

test("date, uuid and numeric types validate actual values without coercion", () => {
  for (const [field, value] of [
    ["birthday", "2024-02-29"],
    ["reference", "12345678-1234-1234-1234-123456789abc"],
    ["score", 1.25],
  ])
    expect(
      buildExample({
        filters: {
          field,
          op: "eq",
          value,
        },
      }).values[1],
    ).toBe(value);
  for (const [field, value] of [
    ["birthday", "2023-02-29"],
    ["birthday", "0000-01-01"],
    ["birthday", "2024-13-01"],
    ["reference", "invalid"],
    ["score", "1.25"],
  ])
    rejectsSearch({
      filters: {
        field,
        op: "eq",
        value,
      },
    });
});
test("complexity budgets reject deep, wide and oversized input", () => {
  let deep = {
    field: "id",
    op: "eq",
    value: 1,
  };
  for (let i = 0; i < 7; i++)
    deep = {
      not: deep,
    };
  rejectsSearch({
    filters: deep,
  });
  rejectsSearch({
    filters: {
      and: Array(50).fill({
        field: "id",
        op: "eq",
        value: 1,
      }),
    },
  });
  rejectsSearch({
    filters: {
      field: "id",
      op: "in",
      value: Array(101).fill(1),
    },
  });
  rejectsSearch({
    filters: {
      field: "name",
      op: "eq",
      value: "x".repeat(1001),
    },
  });
  rejectsSearch(" ".repeat(16385));
  rejectsSearch({
    filters: {
      and: Array(30).fill({
        field: "name",
        op: "eq",
        value: "é".repeat(900),
      }),
    },
  });
  rejectsSearch({
    filters: {
      and: Array(11).fill({
        field: "id",
        op: "in",
        value: Array(100).fill(1),
      }),
    },
  });
});
test("scope fails closed on missing context, missing policy or invalid return", () => {
  expect(() => createSearch(exampleSchema()).build()).toThrow(ValidationError);
  expect(() =>
    createSearch({
      ...exampleSchema(),
      scope: undefined,
    }),
  ).toThrow(ValidationError);
  for (const scope of [() => undefined, () => null, () => Promise.resolve({})])
    expect(() =>
      createSearch({
        ...exampleSchema(),
        scope,
      }).build(),
    ).toThrow(ValidationError);
  const failure = new Error("unauthenticated");
  expect(() =>
    createSearch({
      ...exampleSchema(),
      scope: () => {
        throw failure;
      },
    }).build(),
  ).toThrow(failure);
});
test("a public resource must explicitly opt in through scope returning an empty object", () => {
  const query = createSearch({
    ...exampleSchema(),
    scope: () => ({}),
  }).build();
  expect(query.text).toMatch(/WHERE \(TRUE\) AND \(TRUE\)/);
  expect(query.values).toEqual([25, 0]);
});
test("server schema is snapshotted and query state is isolated across calls", () => {
  const schema = exampleSchema();
  const search = createSearch(schema);
  schema.fields.name.column = "stolen";
  schema.fields.tenant.selectable = true;
  schema.defaultSelect.push("tenant");
  const first = search.build({}, 1);
  first.values.push("pollution");
  expect(search.build({}, 2).values).toEqual([2, 25, 0]);
  expect(search.build({}, 2).text).toMatch(/"full_name" AS "name"/);
  expect(() =>
    search.build(
      {
        select: ["tenant"],
      },
      2,
    ),
  ).toThrow(ValidationError);
});
test("invalid server policies reject SQL expressions and unsupported operators", () => {
  for (const table of [
    "users; DROP TABLE users",
    "a.b.c",
    "a..b",
    "*",
    'users"',
    "__proto__",
    1,
  ])
    expect(() =>
      createSearch({
        ...exampleSchema(),
        table,
      }),
    ).toThrow(ValidationError);
  for (const override of [
    {
      column: "id DESC",
    },
    {
      type: "constructor",
    },
    {
      operators: ["raw"],
    },
    {
      selectable: "yes",
    },
    {
      raw: "sql",
    },
  ]) {
    const schema = exampleSchema();
    Object.assign(schema.fields.id, override);
    expect(() => createSearch(schema)).toThrow(ValidationError);
  }
  expect(() =>
    createSearch({
      ...exampleSchema(),
      fields: {},
    }),
  ).toThrow(ValidationError);
  expect(() =>
    createSearch({
      ...exampleSchema(),
      primaryKey: "tenant",
    }),
  ).toThrow(ValidationError);
});
test("plain JSON only: cycles, functions and class instances are rejected", () => {
  const circular = {};
  circular.self = circular;
  for (const input of [
    circular,
    new Date(),
    {
      filters: () => ({}),
    },
    {
      limit: undefined,
    },
    {
      filters: Array(2049).fill(1),
    },
  ])
    rejectsSearch(input);
});
test("error messages omit secrets and attacker-supplied text", () => {
  const secret = "private-token-do-not-log";
  let failure;
  try {
    buildExample({ filters: { field: "id", op: "eq", value: secret } });
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeInstanceOf(ValidationError);
  expect(failure.message).not.toContain(secret);
  expect(failure.message).toMatch(/expected/);
});
test("datetime accepts UTC instants and rejects invalid dates or local times", () => {
  for (const value of ["2024-02-29T12:30:45Z", "2024-02-29T12:30:45.123Z"])
    expect(
      buildExample({
        filters: {
          field: "created",
          op: "eq",
          value,
        },
      }).values[1],
    ).toBe(value);
  for (const value of [
    "2023-02-29T00:00:00Z",
    "2024-01-01T24:00:00Z",
    "2024-01-01T10:00:00",
    "2024-01-01T00:99:00Z",
  ])
    rejectsSearch({
      filters: {
        field: "created",
        op: "eq",
        value,
      },
    });
});
test("valid boundary budgets still produce bounded queries", () => {
  expect(
    buildExample({
      limit: 100,
      page: 101,
    }).values,
  ).toEqual([7, 100, 10000]);
  const query = buildExample({
    filters: {
      field: "id",
      op: "in",
      value: Array(100).fill(1),
    },
  });
  expect(query.values.length).toBe(103);
  expect(query.text.includes("LIMIT $102 OFFSET $103")).toBeTruthy();
});
test("empty operator lists explicitly disable client filtering", () => {
  const schema = exampleSchema();
  schema.fields.tenant.operators = [];
  const search = createSearch(schema);
  expect(search.build({}, 7).values).toEqual([7, 25, 0]);
  expect(() =>
    search.build(
      {
        filters: {
          field: "tenant",
          op: "eq",
          value: 7,
        },
      },
      7,
    ),
  ).toThrow(ValidationError);
  expect(() =>
    createSearch({
      ...schema,
      defaultSelect: ["id", "id"],
    }),
  ).toThrow(ValidationError);
});
test("placeholder sequence is contiguous across nested groups and a wide variety of values", () => {
  for (let i = 0; i < 100; i++) {
    const value = `${i}'"\\%_--/*\n$${i}; SELECT 1`;
    const filters = {
      and: [
        {
          field: "name",
          op: "eq",
          value,
        },
        {
          field: "id",
          op: "between",
          value: [0, i],
        },
      ],
    };
    const query = buildExample({
      filters,
    });
    expect(query.text.match(/\$\d+/g)).toEqual([
      "$1",
      "$2",
      "$3",
      "$4",
      "$5",
      "$6",
    ]);
    expect(query.values).toEqual([7, value, 0, i, 25, 0]);
  }
});
