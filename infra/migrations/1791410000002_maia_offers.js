/** Keep merchant offers separate from supplier descriptions and tenant-bound.
 * @example npm run migrations:up
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.up = (pgm) => {
  pgm.sql(`
    ALTER TABLE maia_tenants ADD COLUMN inventory_mode text NOT NULL DEFAULT 'untracked'
      CHECK (inventory_mode IN ('untracked', 'tracked'));
    CREATE TABLE maia_offers (
      tenant_id text NOT NULL,
      product_id text NOT NULL,
      price_minor bigint CHECK (price_minor >= 0),
      currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
      quantity integer CHECK (quantity >= 0),
      verified_at timestamptz NOT NULL,
      expires_at timestamptz NOT NULL,
      PRIMARY KEY (tenant_id, product_id),
      FOREIGN KEY (tenant_id, product_id) REFERENCES maia_products(tenant_id, id),
      CHECK (expires_at > verified_at)
    );
  `);
};

exports.down = (pgm) => {
  pgm.sql("DROP TABLE maia_offers; ALTER TABLE maia_tenants DROP COLUMN inventory_mode;");
};
