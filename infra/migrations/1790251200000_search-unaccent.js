/**
 * Install the dictionary used by accent-insensitive searches.
 * @example Run with npm run migrations:up.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 * @returns {void}
 */
exports.up = (pgm) => {
  pgm.createExtension("unaccent", {
    ifNotExists: true,
    schema: "public",
  });
};

// The extension may already be shared by other queries; never infer its removal.
exports.down = false;
