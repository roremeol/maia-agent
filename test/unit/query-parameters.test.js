import { createSearch } from "../../infra/query-parameters.js";
import { ValidationError } from "../../infra/errors.js";
import {
  exampleSchema,
  buildExample,
  rejectsSearch,
} from "../helpers/search-example.js";

test("default query keeps tenant scope, bounded pagination and unique order", () => {
  expect(buildExample()).toEqual({
    text: 'SELECT "id" AS "id", "full_name" AS "name" FROM "public"."customers" WHERE ("tenant_id" = $1) AND (TRUE) ORDER BY "id" ASC LIMIT $2 OFFSET $3',
    values: [7, 25, 0],
  });
});
test("scope cannot be bypassed by client OR or NOT; numbering stays in traversal order", () => {
  const filters = {
    or: [
      {
        field: "id",
        op: "eq",
        value: 1,
      },
      {
        not: {
          field: "id",
          op: "eq",
          value: 2,
        },
      },
    ],
  };
  const query = buildExample({
    filters,
    page: 2,
    limit: 10,
  });
  expect(query.text).toMatch(
    /WHERE \("tenant_id" = \$1\) AND \(\("id" = \$2 OR \(NOT "id" = \$3\)\)\)/,
  );
  expect(query.values).toEqual([7, 1, 2, 10, 10]);
});
for (const [field, value] of [
  ["id", 0],
  ["active", false],
  ["name", ""],
]) {
  test(`regression: ${JSON.stringify(value)} remains a bound value`, () => {
    expect(
      buildExample({
        filters: {
          field,
          op: "eq",
          value,
        },
      }).values,
    ).toEqual([7, value, 25, 0]);
  });
}
for (const value of [
  "' OR 1=1 --",
  "'); DROP TABLE customers; --",
  "$1 $$ /* comment */ %_\\",
  "José 100%",
  "a%27b",
]) {
  test(`hostile/literal string stays exclusively in values: ${value}`, () => {
    const query = buildExample({
      filters: {
        field: "name",
        op: "eq",
        value,
      },
    });
    expect(query.values).toEqual([7, value, 25, 0]);
    expect(query.text).toBe(
      buildExample({
        filters: {
          field: "name",
          op: "eq",
          value: "safe",
        },
      }).text,
    );
  });
}
for (const op of ["gt", "gte", "lt", "lte", "eq"]) {
  test(`comparison ${op} uses a placeholder`, () => {
    expect(
      buildExample({
        filters: {
          field: "id",
          op,
          value: 3,
        },
      }).values,
    ).toEqual([7, 3, 25, 0]);
  });
}
test("neq and isNull have explicit semantics", () => {
  expect(
    buildExample({
      filters: {
        field: "name",
        op: "neq",
        value: "a",
      },
    }).text,
  ).toMatch(/"full_name" <> \$2/);
  for (const value of [true, false]) {
    const query = buildExample({
      filters: {
        field: "name",
        op: "isNull",
        value,
      },
    });
    expect(
      query.text.includes(`"full_name" IS ${value ? "" : "NOT "}NULL`),
    ).toBeTruthy();
    expect(query.values).toEqual([7, 25, 0]);
  }
});
for (const [op, sql] of [
  ["in", "IN"],
  ["nin", "NOT IN"],
  ["between", "BETWEEN"],
]) {
  test(`${op} binds every list value`, () => {
    const query = buildExample({
      filters: {
        field: "id",
        op,
        value: [0, 10],
      },
    });
    expect(query.text.includes(sql)).toBeTruthy();
    expect(query.values).toEqual([7, 0, 10, 25, 0]);
  });
}
for (const [op, prefix, suffix] of [
  ["contains", "'%'", "'%'"],
  ["startsWith", "''", "'%'"],
  ["endsWith", "'%'", "''"],
]) {
  test(`${op} normalizes both sides and escapes metacharacters after unaccent`, () => {
    const query = buildExample({
      filters: {
        field: "name",
        op,
        value: "João%_!\\b",
      },
    });
    expect(query.values[1]).toBe("João%_!\\b");
    const literal =
      "replace(replace(replace(public.unaccent(normalize($2::text, NFC)), '!', '!!'), '%', '!%'), '_', '!_')";
    expect(
      query.text.includes(
        `public.unaccent(normalize("full_name"::text, NFC)) ILIKE (${prefix} || ${literal} || ${suffix}) ESCAPE '!'`,
      ),
    ).toBeTruthy();
  });
}
for (const value of [
  "João",
  "joao",
  "Joa\u0303o",
  "Griô",
  "ação",
  "José' OR TRUE --",
  "％＿！",
]) {
  test(`accent search keeps literal input bound: ${value}`, () => {
    const query = buildExample({
      filters: {
        field: "name",
        op: "contains",
        value,
      },
    });
    expect(query.values).toEqual([7, value, 25, 0]);
    expect(query.text).toBe(
      buildExample({
        filters: {
          field: "name",
          op: "contains",
          value: "safe",
        },
      }).text,
    );
  });
}
test("selection uses public aliases and ordering includes a stable tiebreaker", () => {
  const query = buildExample({
    select: ["name"],
    sort: [
      {
        field: "name",
        direction: "desc",
      },
    ],
  });
  expect(query.text).toMatch(/^SELECT "full_name" AS "name" FROM/);
  expect(query.text).toMatch(/ORDER BY "full_name" DESC, "id" ASC/);
  expect(
    buildExample({
      sort: [
        {
          field: "id",
        },
      ],
    }).text,
  ).toMatch(/ORDER BY "id" ASC LIMIT/);
});
test("JSON input is decoded once; URL escaping belongs to the framework", () => {
  const input = {
    filters: {
      field: "name",
      op: "eq",
      value: "100% %27",
    },
  };
  expect(buildExample(JSON.stringify(input))).toEqual(buildExample(input));
  rejectsSearch(encodeURIComponent(JSON.stringify(input)));
});
for (const input of [
  null,
  [],
  "{",
  "null",
  "[]",
  {
    limit: "10",
  },
  {
    limit: 0,
  },
  {
    limit: 101,
  },
  {
    limit: 1.5,
  },
  {
    limit: Infinity,
  },
  {
    limit: NaN,
  },
  {
    page: -1,
  },
  {
    page: 10002,
  },
  {
    page: 102,
    limit: 100,
  },
  {
    page: Number.MAX_SAFE_INTEGER,
  },
  {
    select: [],
  },
  {
    select: ["*"],
  },
  {
    select: ["id", "id"],
  },
  {
    select: ["tenant"],
  },
  {
    select: ["id; DROP TABLE customers"],
  },
  {
    select: ["constructor"],
  },
  {
    sort: "id DESC",
  },
  {
    sort: [
      {
        field: "name",
        direction: "desc; SELECT 1",
      },
    ],
  },
  {
    sort: [
      {
        field: "tenant",
      },
    ],
  },
  {
    sort: [
      {
        field: "id",
      },
      {
        field: "id",
      },
    ],
  },
  {
    sort: [
      {
        field: "id",
        nulls: "first",
      },
    ],
  },
  {
    sort: [],
  },
  {
    group: "id",
  },
  {
    table: "users",
  },
  {
    scope: {},
  },
  {
    conditions: ["TRUE"],
  },
  {
    filters: {},
  },
  {
    filters: null,
  },
  {
    filters: {
      and: [],
    },
  },
  {
    filters: {
      or: [],
    },
  },
  {
    filters: {
      and: [{}],
      or: [{}],
    },
  },
  {
    filters: {
      not: [],
    },
  },
  {
    filters: {
      field: "tenant",
      op: "eq",
      value: 8,
    },
  },
  {
    filters: {
      field: "id",
      op: "eq",
      value: "1 OR 1=1",
    },
  },
  {
    filters: {
      field: "id",
      op: "eq",
      value: null,
    },
  },
  {
    filters: {
      field: "id",
      op: "eq",
      value: {},
    },
  },
  {
    filters: {
      field: "name",
      op: "regex",
      value: "(a+)+",
    },
  },
  {
    filters: {
      field: "id",
      op: "constructor",
      value: 1,
    },
  },
  {
    filters: {
      field: "constructor",
      op: "eq",
      value: 1,
    },
  },
  {
    filters: {
      field: "id",
      op: "eq OR TRUE",
      value: 1,
    },
  },
  {
    filters: {
      field: "id",
      op: "in",
      value: [],
    },
  },
  {
    filters: {
      field: "id",
      op: "in",
      value: "1,2",
    },
  },
  {
    filters: {
      field: "id",
      op: "between",
      value: [1],
    },
  },
  {
    filters: {
      field: "id",
      op: "between",
      value: [1, 2, 3],
    },
  },
  {
    filters: {
      field: "name",
      op: "isNull",
      value: "true",
    },
  },
  {
    filters: {
      field: "active",
      op: "eq",
      value: "false",
    },
  },
  {
    filters: {
      field: "name",
      op: "eq",
    },
  },
  {
    filters: {
      field: "name",
      op: "eq",
      value: "a\0b",
    },
  },
  {
    filters: {
      field: "id",
      op: "eq",
      value: 1,
      sql: "OR TRUE",
    },
  },
  JSON.parse('{"__proto__":{"polluted":true}}'),
]) {
  test(`reject malformed or unauthorized input: ${JSON.stringify(input)}`, () =>
    rejectsSearch(input));
}
