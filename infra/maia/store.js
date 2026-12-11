import { searchCatalogProducts } from "./catalog-retrieval.js";
import { validateAssistantProfile } from "./assistant-profile.js";

/** Hold synthetic stores and audit records; production implementations use the same methods.
 * @example const repository = new MemoryMaiaStore(fixture);
 */
export class MemoryMaiaStore {
  /** @param {{stores:object[], identities:object[], products:object[], orders:object[]}} fixture */
  constructor(fixture) {
    this.stores = fixture.stores;
    this.identities = fixture.identities;
    this.products = fixture.products;
    this.orders = fixture.orders;
    this.offers = fixture.offers || [];
    this.auditEvents = [];
    this.catalogMappings = new Map();
  }

  /** Resolve only the tenant bound to authenticated context.
   * @example repository.findStore("store-a")
   * @param {string} tenantId
   */
  findStore(tenantId) {
    return this.stores.find((store) => store.id === tenantId) || null;
  }

  /** Save a reviewed profile only at the revision the merchant inspected.
   * @example repository.saveAssistantProfile("store-a", profile, 1)
   */
  saveAssistantProfile(tenantId, profile, expectedRevision) {
    const store = this.findStore(tenantId);
    const revision = store?.assistantProfileRevision || 1;
    if (!store || revision !== expectedRevision)
      throw new Error(
        `Perfil de ${tenantId} revisão ${expectedRevision}; esperado loja existente e revisão ${revision}.`,
      );
    store.assistantProfile = validateAssistantProfile(profile);
    store.assistantProfileRevision = revision + 1;
    return store.assistantProfileRevision;
  }

  /** Resolve kind and role from the tenant's trusted identity record.
   * @example repository.resolveActor("store-a", "buyer-a")
   * @param {string} tenantId @param {string} identityId
   */
  resolveActor(tenantId, identityId) {
    const identity = this.identities.find(
      (item) => item.tenantId === tenantId && item.id === identityId,
    );
    return identity ? { ...identity } : null;
  }

  /** Read only public catalog fields from the authenticated store.
   * @example repository.searchProducts("store-a", "Google")
   * @param {string} tenantId @param {string} query
   */
  searchProducts(tenantId, query) {
    return searchCatalogProducts(
      this.products.filter((item) => item.tenantId === tenantId),
      query,
    );
  }

  /** Read a selected product's supplier cover within its owning store.
   * @example repository.findProductCover("store-a", "isbn-1")
   */
  findProductCover(tenantId, productId) {
    const product = this.products.find(
      (item) => item.tenantId === tenantId && item.id === productId,
    );
    return product?.cover || null;
  }

  /** Read only a merchant offer owned by this store and product.
   * @example repository.findOffer("store-a", "book-1")
   */
  findOffer(tenantId, productId) {
    return (
      this.offers.find(
        (item) => item.tenantId === tenantId && item.productId === productId,
      ) || null
    );
  }

  /** Load an order with tenant and owner constraints in the lookup itself.
   * @example repository.findOrder("store-a", "buyer-a", "order-a")
   * @param {string} tenantId @param {string} buyerId @param {string} orderId
   */
  findOrder(tenantId, buyerId, orderId) {
    const order = this.orders.find(
      (item) =>
        item.tenantId === tenantId &&
        item.buyerId === buyerId &&
        item.id === orderId,
    );
    return order ? { id: order.id, status: order.status } : null;
  }

  /** Append metadata without message text or credentials.
   * @example repository.recordAudit({tenantId:"store-a", event:"tool_denied"})
   * @param {{tenantId:string, event:string, at:string, detail?:string}} event
   */
  recordAudit(event) {
    this.auditEvents.push(Object.freeze({ ...event }));
  }

  /** Retrieve only this tenant's mapping for an exact schema fingerprint.
   * @example repository.findCatalogMapping("store-a", "fingerprint")
   */
  findCatalogMapping(tenantId, fingerprint) {
    return this.catalogMappings.get(`${tenantId}:${fingerprint}`) || null;
  }

  /** Cache a validated mapping suggestion under the owning tenant.
   * @example repository.saveCatalogMapping({tenantId:"store-a",fingerprint:"hash",mapping:{},status:"suggested"})
   */
  saveCatalogMapping(entry) {
    this.catalogMappings.set(`${entry.tenantId}:${entry.fingerprint}`, entry);
  }

  /** Activate a reviewed mapping for one tenant and exact shape.
   * @example repository.approveCatalogMapping("store-a", "hash")
   */
  approveCatalogMapping(tenantId, fingerprint) {
    const key = `${tenantId}:${fingerprint}`;
    this.catalogMappings.set(key, {
      ...this.catalogMappings.get(key),
      status: "approved",
    });
  }
}
