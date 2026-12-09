import database from "infra/database.js";
import { NotFoundError, ValidationError } from "infra/errors.js";
import password from "models/password.js";

/** @typedef {{username: string, email: string, password: string}} RegistrationInput */
/** @typedef {{text: string, values: (string|string[])[]}} RegistrationQuery */

/** @param {RegistrationInput} userObject @param {string} passwordHash @returns {RegistrationQuery} */
function buildUserRegistrationQuery(userObject, passwordHash) {
  return {
    text: `
        INSERT INTO
          users (username, email, password_hash, capacities)
        VALUES
          ($1, $2, $3, $4)
        RETURNING
          *
      ;`,
    values: [
      userObject.username,
      userObject.email,
      passwordHash,
      ["read:activation_token"],
    ],
  };
}

/** Identify a registration uniqueness violation, including wrapped database errors.
 * @example isUserRegistrationConflict({ code: "23505", constraint: "users_email_case_insensitive_unique" })
 * @param {unknown} error
 * @returns {boolean}
 */
export function isUserRegistrationConflict(error) {
  const cause = error?.cause ?? error;
  return (
    cause?.code === "23505" &&
    [
      "users_email_case_insensitive_unique",
      "users_username_case_insensitive_unique",
    ].includes(cause.constraint)
  );
}

/** Create a registration function with its database and hasher supplied by the caller.
 * @example const register = createUserService({ database, password });
 * @param {{database: {query: (query: RegistrationQuery) => Promise<{rows: object[]}>}, password: {hash: (value: string) => Promise<string>}}} dependencies
 * @returns {(userObject: RegistrationInput) => Promise<object>}
 */
export function createUserService({
  database: userDatabase,
  password: hasher,
}) {
  return async function registerUser(userObject) {
    const passwordHash = await hasher.hash(userObject.password);
    try {
      const query = buildUserRegistrationQuery(userObject, passwordHash);
      const result = await userDatabase.query(query);
      return result.rows[0];
    } catch (error) {
      if (!isUserRegistrationConflict(error)) throw error;
      throw new ValidationError({
        message:
          "Não foi possível concluir o cadastro com os dados informados.",
        action: "Confira os dados informados e tente novamente.",
      });
    }
  };
}

const create = createUserService({ database, password });

function createAnonymous() {
  return {
    capacities: ["read:activation_token", "create:session", "create:user"],
  };
}

async function findOneByUsername(username) {
  const query = {
    text: `
      SELECT
        u.*
      FROM users u
      WHERE
        LOWER(u.username) = LOWER($1)
      LIMIT 1
      ;`,
    values: [username],
  };

  const results = await database.query(query);

  if (results.rowCount === 0) {
    throw new NotFoundError({
      message: `O username informado não foi encontrado no sistema.`,
      action: `Verifique se o username está digitado corretamente.`,
    });
  }

  const newUser = results.rows[0];

  return newUser;
}

async function findOneByEmail(email) {
  const query = {
    text: `
      SELECT
        u.*
      FROM users u
      WHERE
        LOWER(u.email) = LOWER($1)
      LIMIT 1
      ;`,
    values: [email],
  };

  const results = await database.query(query);

  if (results.rowCount === 0) return {};

  const foundUser = results.rows[0];

  return foundUser;
}

async function findOneById(userId, options = {}) {
  const query = {
    text: `
      SELECT
        u.*
      FROM users u
      WHERE
        u.id = $1
      LIMIT 1
      ;`,
    values: [userId],
  };

  const results = await database.query(query, options);

  if (results.rowCount === 0) {
    throw new NotFoundError({
      message: `O id "${userId}" não foi encontrado no sistema.`,
      action: 'Verifique se o "id" está digitado corretamente.',
    });
  }

  return results.rows[0];
}

async function addCapacities(userId, features, options = {}) {
  const where = { id: userId };
  const firstWhereArgumentIndex = 2;
  const whereClause = buildWhereClause(where, firstWhereArgumentIndex);

  const query = {
    text: `
      UPDATE
        users
      SET
        ${options.ignoreUpdatedAt ? "" : "updated_at = (now() at time zone 'utc'),"}
        capacities = array_cat(capacities, $1)
      ${whereClause.text}
      RETURNING
        *`,
    values: [features, userId],
  };

  const results = await database.query(query, options);

  return Array.isArray(userId) ? results.rows : results.rows[0];
}

async function removeCapacities(userId, features, options = {}) {
  let lastUpdatedUser;

  if (features?.length > 0) {
    for (const feature of features) {
      const query = {
        text: `
          UPDATE
            users
          SET
            capacities = array_remove(capacities, $1),
            updated_at = (now() at time zone 'utc')
          WHERE
            id = $2
          RETURNING
            *
          ;`,
        values: [feature, userId],
      };

      const results = await database.query(query, options);
      lastUpdatedUser = results.rows[0];
    }
  } else {
    const query = {
      text: `
        UPDATE
          users
        SET
          features = '{}',
          updated_at = (now() at time zone 'utc')
        WHERE
          id = $1
        RETURNING
          *
      ;`,
      values: [userId],
    };

    const results = await database.query(query, options);
    lastUpdatedUser = results.rows[0];
  }

  return lastUpdatedUser;
}

export default Object.freeze({
  create,
  createAnonymous,
  findOneById,
  findOneByEmail,
  findOneByUsername,
  addCapacities,
  removeCapacities,
});

function buildWhereClause(where, nextArgumentIndex = 1) {
  const values = [];
  const conditions = Object.entries(where).map(([column, value]) => {
    values.push(value);
    return Array.isArray(value)
      ? `${column} = ANY ($${nextArgumentIndex++})`
      : `${column} = $${nextArgumentIndex++}`;
  });

  return {
    text: conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
    values: values,
    nextArgumentIndex: nextArgumentIndex,
  };
}
