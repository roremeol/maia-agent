/** Create the minimum identity record for a single application database.
 * @example Run with npm run migrations:up.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 * @returns {void}
 */
exports.up = (pgm) => {
  pgm.createTable("users", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    // Keep the 254-character email limit from the original migration: https://stackoverflow.com/a/1199238
    // Preserve the submitted casing; the login policy below compares emails case-insensitively.
    email: { type: "varchar(254)", notNull: true },
    // A public handle is optional; account identity remains the immutable UUID.
    username: { type: "varchar(30)" },
    // Filled on insert when omitted, but can later be changed independently.
    display_name: { type: "varchar(80)", notNull: true },
    // The bcrypt 72-byte input limit (https://security.stackexchange.com/a/39851) is not the stored hash length.
    // Text leaves room for algorithm changes.
    password_hash: { type: "text", notNull: true },
    // New accounts receive no capacities; only trusted server code may grant them.
    capacities: {
      type: "text[]",
      notNull: true,
      default: pgm.func("ARRAY[]::text[]"),
    },
    // timestamptz keeps the instant unambiguous across application time zones.
    // See https://justatheory.com/2012/04/postgres-use-timestamptz/
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
    updated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
  });

  // A unique lower(email) index prevents two login identities differing only by case.
  pgm.createIndex("users", pgm.func("lower(email)"), {
    name: "users_email_case_insensitive_unique",
    unique: true,
  });
  pgm.createIndex("users", pgm.func("lower(username)"), {
    name: "users_username_case_insensitive_unique",
    unique: true,
    where: "username IS NOT NULL",
  });
  pgm.addConstraint("users", "users_email_trimmed", {
    check: "email = btrim(email) AND email <> ''",
  });
  pgm.addConstraint("users", "users_username_format", {
    check: "username IS NULL OR username ~ '^[A-Za-z][A-Za-z0-9_]{2,29}$'",
  });
  pgm.addConstraint("users", "users_display_name_trimmed", {
    check: "display_name = btrim(display_name) AND display_name <> ''",
  });
  pgm.addConstraint("users", "users_password_hash_not_empty", {
    check: "password_hash <> ''",
  });

  // A trigger can read other columns while still allowing a custom display name.
  pgm.createFunction(
    "users_default_display_name",
    [],
    { returns: "trigger", language: "plpgsql" },
    `BEGIN
      IF NEW.display_name IS NULL OR btrim(NEW.display_name) = '' THEN
        NEW.display_name := COALESCE(NEW.username, 'Usuário ' || left(NEW.id::text, 8));
      ELSE
        NEW.display_name := btrim(NEW.display_name);
      END IF;
      RETURN NEW;
    END;`,
  );
  pgm.createTrigger("users", "users_default_display_name", {
    when: "BEFORE",
    operation: "INSERT",
    level: "ROW",
    function: "users_default_display_name",
  });
};

// Existing user records must not be dropped by an automatic rollback.
exports.down = false;
