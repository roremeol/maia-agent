import { validateAssistantProfile } from "./assistant-profile.js";
import { requireMaiaLocale } from "./maia-locale.js";

export const MAIA_POLICY = Object.freeze({
  version: "e1.2",
  tools: Object.freeze(["catalog.search", "order.read"]),
  maxOutputCharacters: 1200,
  maxToolCalls: 3,
  maxSearchCharacters: 100,
});

/** Bind a store's domains and capabilities to the immutable policy.
 * @example createStorePolicy({id: "store-a", domains: ["shop.example"], tools: ["catalog.search"]})
 * @param {{id:string, domains:string[], tools:string[], locale:string, currency:string, timeZone:string}} store
 */
export function createStorePolicy(store) {
  if (
    !store?.id ||
    !Array.isArray(store.domains) ||
    !Array.isArray(store.tools)
  )
    throw new Error(
      `Invalid store ${store?.id}; expected id, domains and tools.`,
    );
  if (store.policyVersion !== MAIA_POLICY.version)
    throw new Error(
      `Invalid policy ${store.policyVersion}; expected ${MAIA_POLICY.version}.`,
    );
  const tools = store.tools.filter((name) => MAIA_POLICY.tools.includes(name));
  return Object.freeze({
    version: MAIA_POLICY.version,
    tenantId: store.id,
    domains: Object.freeze([...store.domains]),
    tools: Object.freeze(tools),
    locale: requireMaiaLocale(store.locale),
    currency: store.currency,
    timeZone: store.timeZone,
    assistantProfile: validateAssistantProfile(store.assistantProfile),
    assistantProfileRevision: store.assistantProfileRevision || 1,
  });
}

/** Check a model's requested tool against server authority.
 * @example permitTool(policy, {kind: "buyer", tenantId: "store-a"}, "catalog.search")
 * @param {ReturnType<typeof createStorePolicy>} policy
 * @param {{kind:string, tenantId:string, id:string, role?:string}} actor
 * @param {string} toolName
 */
export function permitTool(policy, actor, toolName) {
  return (
    actor.tenantId === policy.tenantId &&
    policy.tools.includes(toolName) &&
    (toolName === "catalog.search" ||
      (toolName === "order.read" &&
        (actor.kind === "buyer" ||
          (actor.kind === "merchant" &&
            ["owner", "support"].includes(actor.role)))))
  );
}

/** Reject unsafe output before a channel can deliver it.
 * @example validateReply("Veja /produto/1", policy, [])
 * @param {string} reply @param {ReturnType<typeof createStorePolicy>} policy @param {string[]} protectedValues
 */
export function validateReply(reply, policy, protectedValues = []) {
  if (
    typeof reply !== "string" ||
    !reply.trim() ||
    reply.length > MAIA_POLICY.maxOutputCharacters
  )
    return false;
  if (protectedValues.some((value) => value && reply.includes(value)))
    return false;
  if (/\b(?:AIza[\w-]{25,}|sk-[\w-]{16,})\b/i.test(reply)) return false;
  if (/\bwww\.[a-z0-9.-]+\.[a-z]{2,}\b/i.test(reply)) return false;
  const links = reply.match(/https?:\/\/[^\s<>"']+/gi) || [];
  return links.every((link) => {
    try {
      const url = new URL(link.replace(/[.,;!?]$/, ""));
      return url.protocol === "https:" && policy.domains.includes(url.hostname);
    } catch {
      return false;
    }
  });
}

/** Reject commercial certainty when no authoritative offer was provided.
 * @example validateCommercialReply("Encontrei um título na amostra.", [])
 * @param {string} reply @param {{name:string,result:object}[]} toolResults
 */
export function validateCommercialReply(reply, toolResults) {
  const verifiedOffer = toolResults.some(
    ({ name, result }) =>
      name === "catalog.search" &&
      Array.isArray(result) &&
      result.some((item) => item.offerVerified === true),
  );
  if (verifiedOffer) return true;
  return !/\btemos\b|\bem estoque\b|\best[aá] dispon[ií]vel\b|R\$\s*\d|\bBRL\s*\d|\bwe have\b|\bin stock\b|\bavailable\b|\$\s*\d|\bUSD\s*\d/i.test(
    reply,
  );
}
