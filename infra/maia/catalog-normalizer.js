/** Adapt a connector's public product fields to the MAIA catalog contract.
 * @example normalizeCatalogProduct({barras:978, titulo_site:"Livro", sinopse:"Texto"}, {id:["barras"],title:["titulo_site"],description:["sinopse"]})
 * @param {Record<string, unknown>} record
 * @param {{id:string[],title:string[],description?:string[],isbn?:string[],cover?:string[]}} mapping
 */
export function normalizeCatalogProduct(record, mapping) {
  const id = firstMappedText(record, mapping.id);
  const title = firstMappedText(record, mapping.title);
  if (!id || !title)
    throw new Error(
      `Produto incompleto id=${id || "(vazio)"}, title=${title || "(vazio)"}; esperado identificador e título públicos.`,
    );
  return {
    id,
    title,
    description: mappedDescription(record, mapping.description || []),
    isbn: firstMappedText(record, mapping.isbn || []),
    cover: firstMappedText(record, mapping.cover || []),
  };
}

/** Read the first public scalar selected by a connector mapping.
 * @example firstMappedText({book:{name:"Livro"}}, ["book.name"])
 * @param {Record<string, unknown>} record @param {string[]} paths
 */
export function firstMappedText(record, paths) {
  for (const path of paths) {
    const value = mappedValue(record, path);
    if (typeof value === "string" || typeof value === "number") {
      const text = String(value).trim().replace(/^"|"$/g, "");
      if (text) return text;
    }
  }
  return "";
}

/** Join explicitly public prose fields without flattening arbitrary record data.
 * @example mappedDescription({a:"Texto",b:"Mais"}, ["a","b"])
 * @param {Record<string, unknown>} record @param {string[]} paths
 */
export function mappedDescription(record, paths) {
  return paths
    .map((path) => mappedValue(record, path))
    .flatMap((value) => (Array.isArray(value) ? value : [value]))
    .filter((value) => typeof value === "string")
    .map((value) => value.trim().replace(/^"|"$/g, ""))
    .join(" ")
    .slice(0, 20000);
}

/** Traverse only named own properties; mapped paths never execute code.
 * @example mappedValue({book:{name:"Livro"}}, "book.name")
 * @param {Record<string, unknown>} record @param {string} path
 */
export function mappedValue(record, path) {
  if (typeof path !== "string" || path.split(".").length > 5) return undefined;
  let current = record;
  for (const key of path.split(".")) {
    if (["__proto__", "prototype", "constructor"].includes(key))
      return undefined;
    if (!current || typeof current !== "object" || !Object.hasOwn(current, key))
      return undefined;
    const property = Object.getOwnPropertyDescriptor(current, key);
    if (!property || !("value" in property)) return undefined;
    current = property.value;
  }
  return current;
}
