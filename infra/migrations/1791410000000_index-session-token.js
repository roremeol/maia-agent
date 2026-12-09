exports.up = (pgm) => {
  // Session lookup and uniqueness must be enforced by PostgreSQL, including on existing installations.
  pgm.createIndex("sessions", "token", { name: "sessions_token_unique", unique: true });
};

exports.down = (pgm) => {
  pgm.dropIndex("sessions", "token", { name: "sessions_token_unique" });
};
