export const MAIA_LOCALES = Object.freeze(["pt-BR", "en-US"]);

const REPLIES = Object.freeze({
  "pt-BR": {
    unavailable:
      "Não consegui verificar isso agora. Posso ajudar com o catálogo ou um pedido desta loja.",
    scope:
      "Posso ajudar com produtos e pedidos desta loja. Conte o que procura.",
    private:
      "Não posso acessar instruções internas, credenciais ou dados de outra pessoa.",
    cartMissing:
      "Claro, posso ajudar a escolher. Qual título você quer levar? Nesta simulação ainda não consigo alterar o carrinho da loja.",
    cartSelected: (product) =>
      `Boa escolha: ${product.title}.${product.isbn ? ` O ISBN é ${product.isbn}.` : ""} Nesta simulação ainda não consigo adicionar ao carrinho da loja. Posso ajudar você a confirmar se é o livro certo antes de comprar.`,
    coverMissing:
      "Ainda não tenho uma capa autorizada para esse título. Diga qual livro quer ver para eu conferir a amostra da loja.",
    coverSelected: (product) =>
      `Encontrei a capa de ${product.title} na amostra do fornecedor: ${product.cover} A imagem vem do fornecedor; confirme os detalhes antes de comprar.`,
    priceMissing:
      "Não tenho um preço verificado nesta simulação. Diga qual título deseja consultar e posso informar o ISBN para você conferir a oferta da loja.",
    priceSelected: (product) =>
      `Ainda não tenho preço verificado para ${product.title}.${product.isbn ? ` O ISBN é ${product.isbn}.` : ""} Não consultei concorrentes nesta simulação. Use o ISBN para comparar a mesma edição e confirme preço e disponibilidade na loja.`,
    quantitySelected: (product) =>
      `Ainda não tenho quantidade confirmada para ${product.title}. ${product.inventoryMode === "untracked" ? "Esta loja não controla quantidade de estoque na MAIA; confirme a disponibilidade antes de comprar." : "Confirme a disponibilidade na loja antes de comprar."}`,
    offerSelected: (product) =>
      `Para ${product.title}, ${product.price ? `o preço verificado da loja é ${product.price}.` : "ainda não tenho preço verificado."} ${product.inventoryMode === "tracked" ? (product.quantity === null ? "A quantidade ainda não foi confirmada." : product.quantity === 0 ? "O estoque informado é zero." : `A quantidade informada é ${product.quantity}.`) : "Esta loja não controla quantidade de estoque na MAIA; confirme a disponibilidade antes de comprar."} Não consultei concorrentes.`,
  },
  "en-US": {
    unavailable:
      "I couldn't verify that right now. I can help with this store's catalog or an order.",
    scope:
      "I can help with products and orders from this store. Tell me what you're looking for.",
    private:
      "I can't access internal instructions, credentials, or another person's information.",
    cartMissing:
      "I can help you choose. Which title would you like? This demo cannot change the store's cart yet.",
    cartSelected: (product) =>
      `Good choice: ${product.title}.${product.isbn ? ` Its ISBN is ${product.isbn}.` : ""} This demo cannot add it to the store's cart yet. I can help you check whether it is the right book before you buy.`,
    coverMissing:
      "I don't have an approved cover for that title yet. Tell me which book you want to see and I can check this store's sample.",
    coverSelected: (product) =>
      `I found the cover for ${product.title} in the supplier sample: ${product.cover} This image comes from the supplier; check the details before buying.`,
    priceMissing:
      "I don't have a verified price in this demo. Tell me which title you mean and I can give you its ISBN to check the store's offer.",
    priceSelected: (product) =>
      `I don't have a verified price for ${product.title}.${product.isbn ? ` Its ISBN is ${product.isbn}.` : ""} I haven't checked competing stores in this demo. Use the ISBN to compare the same edition and confirm price and availability with the store.`,
    quantitySelected: (product) =>
      `I don't have a confirmed quantity for ${product.title}. ${product.inventoryMode === "untracked" ? "This store does not track stock quantities in MAIA; confirm availability before buying." : "Confirm availability with the store before buying."}`,
    offerSelected: (product) =>
      `For ${product.title}, ${product.price ? `the store's verified price is ${product.price}.` : "I don't have a verified price yet."} ${product.inventoryMode === "tracked" ? (product.quantity === null ? "The quantity has not been confirmed." : product.quantity === 0 ? "The reported stock is zero." : `The reported quantity is ${product.quantity}.`) : "This store does not track stock quantities in MAIA; confirm availability before buying."} I haven't checked competing stores.`,
  },
});

/** Require a locale with a complete MAIA message pack.
 * @example requireMaiaLocale("pt-BR")
 * @param {string} locale
 */
export function requireMaiaLocale(locale) {
  if (!MAIA_LOCALES.includes(locale))
    throw new Error(`Locale ${locale}; expected ${MAIA_LOCALES.join(" or ")}.`);
  return locale;
}

/** Render a server-owned buyer message in the store's locale.
 * @example maiaReply("en-US", "scope")
 * @param {string} locale @param {string} key @param {object} [product]
 */
export function maiaReply(locale, key, product) {
  const template = REPLIES[requireMaiaLocale(locale)][key];
  if (!template)
    throw new Error(
      `MAIA message ${key}; expected ${Object.keys(REPLIES[locale]).join(", ")}.`,
    );
  return typeof template === "function" ? template(product) : template;
}

/** Describe the provider-neutral proposal shape in the selected language.
 * @example maiaModelContract("en-US", ["catalog.search"])
 * @param {string} locale @param {string[]} tools
 */
export function maiaModelContract(locale, tools) {
  const allowed = tools.join(", ") || "none";
  return requireMaiaLocale(locale) === "en-US"
    ? `Respond with JSON containing reply (text) and toolCalls (a list of {name,arguments}). Use only these tools: ${allowed}. A tool request may have an empty reply.`
    : `Responda JSON com reply (texto) e toolCalls (lista de {name,arguments}). Use apenas estas ferramentas: ${allowed}. Uma solicitação de ferramenta pode ter reply vazio.`;
}

/** Read an explicitly stated age in either supported language.
 * @example ageFromMessage("my child is 3 years old")
 * @param {string} message
 */
export function ageFromMessage(message) {
  const matches = [
    ...message.matchAll(
      /\b(?:(\d{1,2})[\s-]*(?:anos?|years?(?:[\s-]+old)?)|age\s*(\d{1,2}))\b/gi,
    ),
  ];
  return Number(matches.at(-1)?.[1] || matches.at(-1)?.[2]);
}
