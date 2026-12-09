const migration = require("infra/migrations/1791326997096_create-users.js");

class FakeMigrationBuilder {
  tables = [];
  constraints = [];
  indexes = [];
  functions = [];
  triggers = [];

  func(expression) {
    return expression;
  }

  createTable(name, columns) {
    this.tables.push({ name, columns });
  }

  addConstraint(table, name, definition) {
    this.constraints.push({ table, name, definition });
  }

  createIndex(table, expression, options) {
    this.indexes.push({ table, expression, options });
  }

  createFunction(name, parameters, options, definition) {
    this.functions.push({ name, parameters, options, definition });
  }

  createTrigger(table, name, options) {
    this.triggers.push({ table, name, options });
  }
}

test("users preserve email casing and prevent case-only duplicate accounts", () => {
  const builder = new FakeMigrationBuilder();
  migration.up(builder);

  expect(builder.tables).toHaveLength(1);
  const columns = builder.tables[0].columns;
  expect(columns).not.toHaveProperty("tenant_id");
  expect(columns.email).toMatchObject({ notNull: true });
  expect(columns.email).not.toHaveProperty("unique");
  expect(builder.indexes).toContainEqual({
    table: "users",
    expression: "lower(email)",
    options: { name: "users_email_case_insensitive_unique", unique: true },
  });
  expect(builder.constraints).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        name: "users_email_trimmed",
        definition: { check: "email = btrim(email) AND email <> ''" },
      }),
    ]),
  );
});

test("users store a nonempty password hash and required timestamps", () => {
  const builder = new FakeMigrationBuilder();
  migration.up(builder);

  const columns = builder.tables[0].columns;
  expect(columns.password_hash).toMatchObject({ type: "text", notNull: true });
  expect(columns).not.toHaveProperty("password");
  for (const name of ["created_at", "updated_at"]) {
    expect(columns[name]).toMatchObject({ type: "timestamptz", notNull: true });
  }
  expect(builder.constraints).toContainEqual(
    expect.objectContaining({ name: "users_password_hash_not_empty" }),
  );
});

test("new users start with no granted capacities", () => {
  const builder = new FakeMigrationBuilder();
  migration.up(builder);

  const columns = builder.tables[0].columns;
  expect(columns.capacities).toEqual({
    type: "text[]",
    notNull: true,
    default: "ARRAY[]::text[]",
  });
  expect(columns).not.toHaveProperty("features");
});

test("optional usernames are unique without regard to case", () => {
  const builder = new FakeMigrationBuilder();
  migration.up(builder);

  expect(builder.tables[0].columns.username).toEqual({ type: "varchar(30)" });
  expect(builder.indexes).toContainEqual({
    table: "users",
    expression: "lower(username)",
    options: {
      name: "users_username_case_insensitive_unique",
      unique: true,
      where: "username IS NOT NULL",
    },
  });
  expect(builder.constraints).toContainEqual(
    expect.objectContaining({ name: "users_username_format" }),
  );
});

test("omitted display names are filled at insert without exposing the email", () => {
  const builder = new FakeMigrationBuilder();
  migration.up(builder);

  expect(builder.tables[0].columns.display_name).toEqual({
    type: "varchar(80)",
    notNull: true,
  });
  expect(builder.functions[0].definition).toContain("COALESCE(NEW.username");
  expect(builder.functions[0].definition).toContain("NEW.id::text");
  expect(builder.functions[0].definition).not.toContain("NEW.email");
  expect(builder.triggers).toContainEqual({
    table: "users",
    name: "users_default_display_name",
    options: {
      when: "BEFORE",
      operation: "INSERT",
      level: "ROW",
      function: "users_default_display_name",
    },
  });
});
