/** Establish MAIA-owned tenant, identity and audit boundaries.
 * @example npm run migrations:up
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE maia_tenants (
      id text PRIMARY KEY,
      display_name text NOT NULL,
      locale text NOT NULL,
      currency text NOT NULL,
      time_zone text NOT NULL,
      domains text[] NOT NULL DEFAULT '{}',
      tools text[] NOT NULL DEFAULT '{}',
      policy_version text NOT NULL,
      assistant_profile jsonb NOT NULL DEFAULT '{"businessType":"retail","tone":"warm","catalogSource":"store_catalog"}'::jsonb
        CHECK (jsonb_typeof(assistant_profile) = 'object'),
      assistant_profile_revision integer NOT NULL DEFAULT 1 CHECK (assistant_profile_revision > 0),
      model_strategies jsonb NOT NULL
        CHECK (jsonb_typeof(model_strategies) = 'array' AND jsonb_array_length(model_strategies) BETWEEN 1 AND 2),
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE maia_identities (
      tenant_id text NOT NULL REFERENCES maia_tenants(id),
      id text NOT NULL,
      kind text NOT NULL CHECK (kind IN ('buyer', 'merchant')),
      external_reference_hash text,
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (tenant_id, id),
      UNIQUE (tenant_id, external_reference_hash)
    );
    CREATE TABLE maia_memberships (
      tenant_id text NOT NULL,
      identity_id text NOT NULL,
      role text NOT NULL CHECK (role IN ('owner', 'support', 'viewer')),
      PRIMARY KEY (tenant_id, identity_id),
      FOREIGN KEY (tenant_id, identity_id) REFERENCES maia_identities(tenant_id, id)
    );
    CREATE TABLE maia_products (
      tenant_id text NOT NULL REFERENCES maia_tenants(id),
      id text NOT NULL,
      title text NOT NULL,
      description text,
      isbn text,
      cover text,
      PRIMARY KEY (tenant_id, id)
    );
    CREATE TABLE maia_catalog_mappings (
      tenant_id text NOT NULL REFERENCES maia_tenants(id),
      fingerprint text NOT NULL,
      mapping jsonb NOT NULL CHECK (jsonb_typeof(mapping) = 'object'),
      status text NOT NULL CHECK (status IN ('suggested', 'approved')),
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (tenant_id, fingerprint)
    );
    CREATE TABLE maia_orders (
      tenant_id text NOT NULL,
      id text NOT NULL,
      buyer_id text NOT NULL,
      status text NOT NULL,
      PRIMARY KEY (tenant_id, id),
      FOREIGN KEY (tenant_id, buyer_id) REFERENCES maia_identities(tenant_id, id)
    );
    CREATE TABLE maia_audit_events (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      tenant_id text NOT NULL REFERENCES maia_tenants(id),
      event text NOT NULL,
      at timestamptz NOT NULL,
      detail text
    );
    CREATE INDEX maia_orders_owner_idx ON maia_orders(tenant_id, buyer_id, id);
    CREATE INDEX maia_audit_tenant_time_idx ON maia_audit_events(tenant_id, at DESC);
  `);
};

// Audit records should never be removed by an automatic rollback.
exports.down = false;
