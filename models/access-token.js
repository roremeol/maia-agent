// import { ForbiddenError, NotFoundError } from "infra/errors.js";
import database from "infra/database.js";

async function create(accessData) {
  const query = {
    text: `
      INSERT INTO access_tokens (created_by, scope, expires_at)
      VALUES($1, $2, $3)
      RETURNING *;`,
    values: [
      accessData.created_by,
      accessData.scope,
      accessData?.expires_at || null,
    ],
  };

  const results = await database.query(query);
  return results.rows[0];
}

async function _delete({ token_id, created_by, bypass_created_by = false }) {
  const query = {
    text: `
      UPDATE
        access_tokens
      SET
        expires_at = timezone('utc', now()),
        updated_at = timezone('utc', now())
      WHERE
        id = $1
        ${!bypass_created_by && "AND created_by = $2"}
      RETURNING *;`,
    values: !bypass_created_by ? [token_id, created_by] : [token_id],
  };

  const results = await database.query(query);
  return results.rows[0];
}

async function findOneByTokenId(token_id) {
  const query = {
    text: `
      SELECT
        *
      FROM
        access_tokens
      WHERE
        id = $1
      AND
      (
          expires_at IS NULL
        OR
          expires_at > timezone('utc', now())
      )
      ;`,
    values: [token_id],
  };

  const results = await database.query(query);
  return results.rows.length > 0 ? results.rows[0] : null;
}

function nowPlusMinutes(minutes = 0) {
  const now = new Date();
  now.setMinutes(now.getMinutes() + minutes);
  return now.toISOString();
}

export default Object.freeze({
  create,
  findOneByTokenId,
  delete: _delete,
  nowPlusMinutes,
});
