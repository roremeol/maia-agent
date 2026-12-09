exports.up = (pgm) => {
  pgm.createTable("sessions",{
    id: {
      type: "uuid",
      notNull: true,
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },

    token: {
      type: 'varchar(96)',
      notNull: true,
    },

    user_id: {
      type: 'uuid',
      notNull: true,
    },

    expires_at: {
      type: 'timestamptz',
      notNull: true,
    },

    // Porque timestamptz? https://justatheory.com/2012/04/postgres-use-timestamptz/
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("timezone('utc', now())"),
    },

    updated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("timezone('utc', now())"),
    }
  })
};

exports.down = false
