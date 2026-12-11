import { searchCatalogProducts } from "./catalog-retrieval.js";
import { validateAssistantProfile } from "./assistant-profile.js";

/** Persist MAIA facts through parameterized tenant-scoped queries.
 * @example new PostgresMaiaStore({query: pool.query.bind(pool)})
 */
export class PostgresMaiaStore {
  /** @param {{query:(statement:{text:string,values:unknown[]})=>Promise<{rows:object[]}>}} executor */
  constructor(executor) {
    this.executor = executor;
  }

  /** Resolve store configuration using authenticated tenant ID.
   * @example await repository.findStore("store-a")
   * @param {string} tenantId
   */
  async findStore(tenantId) {
    const result = await this.executor.query({
      text: 'SELECT id, domains, tools, locale, currency, inventory_mode AS "inventoryMode", time_zone AS "timeZone", policy_version AS "policyVersion", assistant_profile AS "assistantProfile", assistant_profile_revision AS "assistantProfileRevision", model_strategies AS "modelStrategies" FROM maia_tenants WHERE id = $1',
      values: [tenantId],
    });
    return result.rows[0] || null;
  }

  /** Save a reviewed profile with optimistic revision control.
   * @example await repository.saveAssistantProfile("store-a", profile, 1)
   */
  async saveAssistantProfile(tenantId, profile, expectedRevision) {
    const approved = validateAssistantProfile(profile);
    const result = await this.executor.query({
      text: 'UPDATE maia_tenants SET assistant_profile = $2, assistant_profile_revision = assistant_profile_revision + 1 WHERE id = $1 AND assistant_profile_revision = $3 RETURNING assistant_profile_revision AS "assistantProfileRevision"',
      values: [tenantId, JSON.stringify(approved), expectedRevision],
    });
    if (!result.rows[0])
      throw new Error(
        `Perfil de ${tenantId} revisão ${expectedRevision}; esperado loja existente e revisão atual.`,
      );
    return result.rows[0].assistantProfileRevision;
  }

  /** Resolve identity and role within the authenticated tenant.
   * @example await repository.resolveActor("store-a", "buyer-a")
   * @param {string} tenantId @param {string} identityId
   */
  async resolveActor(tenantId, identityId) {
    const result = await this.executor.query({
      text: 'SELECT i.tenant_id AS "tenantId", i.id, i.kind, m.role FROM maia_identities i LEFT JOIN maia_memberships m ON m.tenant_id = i.tenant_id AND m.identity_id = i.id WHERE i.tenant_id = $1 AND i.id = $2',
      values: [tenantId, identityId],
    });
    return result.rows[0] || null;
  }

  /** Search only public fields within a tenant.
   * @example await repository.searchProducts("store-a", "livro")
   * @param {string} tenantId @param {string} query
   */
  async searchProducts(tenantId, query) {
    const result = await this.executor.query({
      text: "SELECT id, title, description, isbn FROM maia_products WHERE tenant_id = $1 ORDER BY title LIMIT 1000",
      values: [tenantId],
    });
    return searchCatalogProducts(result.rows, query);
  }

  /** Read only the selected cover through a tenant and product bound query.
   * @example await repository.findProductCover("store-a", "isbn-1")
   */
  async findProductCover(tenantId, productId) {
    const result = await this.executor.query({
      text: "SELECT cover FROM maia_products WHERE tenant_id = $1 AND id = $2",
      values: [tenantId, productId],
    });
    return result.rows[0]?.cover || null;
  }

  /** Read only a tenant-bound offer; the runtime checks its expiry and shape.
   * @example await repository.findOffer("store-a", "book-1")
   */
  async findOffer(tenantId, productId) {
    const result = await this.executor.query({
      text: 'SELECT price_minor AS "priceMinor", currency, quantity, verified_at AS "verifiedAt", expires_at AS "expiresAt" FROM maia_offers WHERE tenant_id = $1 AND product_id = $2',
      values: [tenantId, productId],
    });
    return result.rows[0] || null;
  }

  /** Keep tenant and verified owner in the same order query.
   * @example await repository.findOrder("store-a", "buyer-a", "order-a")
   * @param {string} tenantId @param {string} buyerId @param {string} orderId
   */
  async findOrder(tenantId, buyerId, orderId) {
    const result = await this.executor.query({
      text: "SELECT id, status FROM maia_orders WHERE tenant_id = $1 AND buyer_id = $2 AND id = $3",
      values: [tenantId, buyerId, orderId],
    });
    return result.rows[0] || null;
  }

  /** Write only permitted audit metadata.
   * @example await repository.recordAudit({tenantId:"store-a",event:"tool_denied",at:new Date().toISOString()})
   * @param {{tenantId:string,event:string,at:string,detail?:string}} event
   */
  async recordAudit(event) {
    await this.executor.query({
      text: "INSERT INTO maia_audit_events (tenant_id, event, at, detail) VALUES ($1, $2, $3, $4)",
      values: [event.tenantId, event.event, event.at, event.detail || null],
    });
  }

  /** Read a cached mapping only for the requested tenant and schema.
   * @example await repository.findCatalogMapping("store-a", "fingerprint")
   */
  async findCatalogMapping(tenantId, fingerprint) {
    const result = await this.executor.query({
      text: 'SELECT tenant_id AS "tenantId", fingerprint, mapping, status FROM maia_catalog_mappings WHERE tenant_id = $1 AND fingerprint = $2',
      values: [tenantId, fingerprint],
    });
    return result.rows[0] || null;
  }

  /** Persist a validated suggestion without activating it for catalog use.
   * @example await repository.saveCatalogMapping({tenantId:"store-a",fingerprint:"hash",mapping:{},status:"suggested"})
   */
  async saveCatalogMapping(entry) {
    await this.executor.query({
      text: "INSERT INTO maia_catalog_mappings (tenant_id, fingerprint, mapping, status) VALUES ($1, $2, $3, $4) ON CONFLICT (tenant_id, fingerprint) DO NOTHING",
      values: [
        entry.tenantId,
        entry.fingerprint,
        JSON.stringify(entry.mapping),
        entry.status,
      ],
    });
  }

  /** Activate a reviewed suggestion for one tenant and exact shape.
   * @example await repository.approveCatalogMapping("store-a", "hash")
   */
  async approveCatalogMapping(tenantId, fingerprint) {
    await this.executor.query({
      text: "UPDATE maia_catalog_mappings SET status = 'approved' WHERE tenant_id = $1 AND fingerprint = $2 AND status = 'suggested'",
      values: [tenantId, fingerprint],
    });
  }
}
