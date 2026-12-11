import { createHash } from "node:crypto";
import { normalizeCatalogProduct } from "./catalog-normalizer.js";

const MAPPING_FIELDS = ["id", "title", "description", "isbn", "cover"];
const PRIVATE_FIELD =
  /(?:secret|senha|password|token|credential|chave|custo|cost|margem|desconto|discount|pre[cç]o|price|estoque|stock|cliente|customer|buyer|email|telefone|phone)/i;

/** List field paths, never sample values, from a supplier product shape.
 * @example catalogFieldPaths({book:{title:"A Casa"}})
 * @param {Record<string, unknown>} record
 */
export function catalogFieldPaths(record) {
  const paths = [];
  function visit(value, prefix, depth) {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      depth > 4
    )
      return;
    for (const key of Object.keys(value).sort()) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (PRIVATE_FIELD.test(key) || paths.length >= 100) continue;
      const property = Object.getOwnPropertyDescriptor(value, key);
      if (!property || !("value" in property)) continue;
      paths.push(path);
      visit(property.value, path, depth + 1);
    }
  }
  visit(record, "", 1);
  return paths;
}

/** Identify a supplier shape without using product or customer values.
 * @example catalogShapeFingerprint({title:"Livro"})
 * @param {Record<string, unknown>} record
 */
export function catalogShapeFingerprint(record) {
  const paths = catalogFieldPaths(record);
  return createHash("sha256").update(JSON.stringify(paths)).digest("hex");
}

/** Validate an AI field proposal against the current shape and one example record.
 * @example validateCatalogMapping({id:["isbn"],title:["name"]}, {isbn:"1",name:"Livro"})
 * @param {Record<string, unknown>} mapping @param {Record<string, unknown>} record
 */
export function validateCatalogMapping(mapping, record) {
  const paths = new Set(catalogFieldPaths(record));
  if (!mapping || typeof mapping !== "object" || Array.isArray(mapping))
    throw new Error("Mapeamento inválido: esperado objeto com id e title.");
  const invalidKey = Object.keys(mapping).find(
    (key) => !MAPPING_FIELDS.includes(key),
  );
  if (invalidKey)
    throw new Error(
      `Campo de mapeamento ${invalidKey}; esperado id, title, description, isbn ou cover.`,
    );
  for (const [field, selected] of Object.entries(mapping)) {
    if (
      !Array.isArray(selected) ||
      selected.length > 5 ||
      selected.some((path) => typeof path !== "string" || !paths.has(path))
    )
      throw new Error(
        `Caminhos de ${field} inválidos; esperado até 5 caminhos públicos do formato atual.`,
      );
  }
  if (!mapping.id?.length || !mapping.title?.length)
    throw new Error("Mapeamento incompleto: esperado id e title não vazios.");
  normalizeCatalogProduct(record, mapping);
  return mapping;
}

/** Ask a provider-neutral model to suggest a mapping and cache it per tenant and shape.
 * @example await proposeCatalogMapping({tenantId:"store-a",record,model,repository})
 * @param {{tenantId:string,record:Record<string,unknown>,model:object,repository:object}} input
 */
export async function proposeCatalogMapping(input) {
  const fingerprint = catalogShapeFingerprint(input.record);
  const cached = await input.repository.findCatalogMapping(
    input.tenantId,
    fingerprint,
  );
  if (cached) {
    validateCatalogMapping(cached.mapping, input.record);
    return cached;
  }
  const proposal = await input.model.generate(
    mappingModelInput(catalogFieldPaths(input.record)),
  );
  if (proposal.toolCalls?.length || typeof proposal.reply !== "string")
    throw new Error(
      "Proposta de mapeamento inválida; esperado reply JSON e nenhuma ferramenta.",
    );
  const mapping = validateCatalogMapping(
    JSON.parse(proposal.reply),
    input.record,
  );
  const entry = {
    tenantId: input.tenantId,
    fingerprint,
    mapping,
    status: "suggested",
  };
  await input.repository.saveCatalogMapping(entry);
  return entry;
}

/** Approve a cached suggestion after trusted review of the public mapping.
 * @example await approveCatalogMapping({tenantId:"store-a",record,repository})
 * @param {{tenantId:string,record:Record<string,unknown>,repository:object}} input
 */
export async function approveCatalogMapping(input) {
  const fingerprint = catalogShapeFingerprint(input.record);
  const entry = await input.repository.findCatalogMapping(
    input.tenantId,
    fingerprint,
  );
  if (!entry)
    throw new Error(
      `Mapeamento ${fingerprint} ausente para ${input.tenantId}; esperado sugestão validada.`,
    );
  validateCatalogMapping(entry.mapping, input.record);
  await input.repository.approveCatalogMapping(input.tenantId, fingerprint);
  return { ...entry, status: "approved" };
}

/** Normalize through an approved tenant mapping, never an unchecked AI suggestion.
 * @example await normalizeMappedCatalogProduct({tenantId:"store-a",record,repository})
 * @param {{tenantId:string,record:Record<string,unknown>,repository:object}} input
 */
export async function normalizeMappedCatalogProduct(input) {
  const fingerprint = catalogShapeFingerprint(input.record);
  const entry = await input.repository.findCatalogMapping(
    input.tenantId,
    fingerprint,
  );
  if (entry?.status !== "approved")
    throw new Error(
      `Mapeamento ${fingerprint} para ${input.tenantId} não aprovado; esperado status approved.`,
    );
  validateCatalogMapping(entry.mapping, input.record);
  return normalizeCatalogProduct(input.record, entry.mapping);
}

/** Give schema discovery no record values, tools, orders or customer context.
 * @example mappingModelInput(["isbn", "titulo", "sinopse"])
 * @param {string[]} paths
 */
export function mappingModelInput(paths) {
  return {
    message: JSON.stringify({ fieldPaths: paths }),
    history: [],
    toolResults: [],
    allowedTools: [],
    instruction:
      "Sugira apenas caminhos de campos públicos para um produto. Responda em reply com JSON contendo arrays id, title e opcionalmente description, isbn, cover. Use apenas caminhos de fieldPaths. Não use campos de preço, estoque, custo, clientes ou credenciais. Não solicite ferramentas. Não há valores de produtos nesta tarefa.",
  };
}
