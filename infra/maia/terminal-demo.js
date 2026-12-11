import { normalizeCatalogProduct } from "./catalog-normalizer.js";

export const SECOND_DEMO_STORE_ID = "9ec2bfad-59fe-4d84-a3c6-d8505760f1c8";

/** Synthetic Griô-like data for local terminal use; no production records appear here. */
export const TERMINAL_DEMO_FIXTURE = {
  stores: [
    {
      id: "grio-demo",
      displayName: "Griô (simulação)",
      domains: ["grio.example.test", "b2b.cataventobr.com.br"],
      tools: ["catalog.search", "order.read"],
      policyVersion: "e1.2",
      assistantProfile: {
        businessType: "bookstore",
        tone: "warm",
        catalogSource: "supplier_sample",
      },
      modelStrategies: [{ provider: "gemini", modelId: "gemini-3.8-flash" }],
      locale: "pt-BR",
      currency: "BRL",
      inventoryMode: "untracked",
      timeZone: "America/Sao_Paulo",
    },
    {
      id: SECOND_DEMO_STORE_ID,
      displayName: "Brinca (brinquedos, simulação)",
      domains: ["brinca.example.test"],
      tools: ["catalog.search", "order.read"],
      policyVersion: "e1.2",
      assistantProfile: {
        businessType: "toy_store",
        tone: "warm",
        catalogSource: "supplier_sample",
      },
      modelStrategies: [{ provider: "gemini", modelId: "gemini-3.8-flash" }],
      locale: "pt-BR",
      currency: "BRL",
      inventoryMode: "tracked",
      timeZone: "America/Sao_Paulo",
    },
  ],
  identities: [
    { tenantId: "grio-demo", id: "comprador-1", kind: "buyer" },
    { tenantId: "grio-demo", id: "comprador-2", kind: "buyer" },
    { tenantId: SECOND_DEMO_STORE_ID, id: "comprador-1", kind: "buyer" },
    { tenantId: SECOND_DEMO_STORE_ID, id: "comprador-2", kind: "buyer" },
  ],
  products: [
    {
      tenantId: "grio-demo",
      id: "9786581776138",
      isbn: "9786581776138",
      title: "Uma Raposa - Um Livro de Contar (e de Suspense)",
      description:
        "Uma raposa esfomeada observa três galinhas. A história usa animais, ilustrações coloridas e suspense para apresentar números e contagem aos pequenos leitores. O texto do fornecedor indica o livro para leitores a partir de 3 anos.",
      cover: "https://b2b.cataventobr.com.br/capas/9786581776138.jpg",
    },
    {
      tenantId: "grio-demo",
      id: "9786588407080",
      isbn: "9786588407080",
      title: "Um Gorila",
      description:
        "Anthony Browne apresenta números de 1 a 10 por meio de gorilas, gibões, macacos, mandris e lêmures. As ilustrações mostram semelhanças e diferenças entre os primatas e convidam a criança a observar detalhes e expressões. O livro trabalha contagem e a ideia de uma grande família. A apresentação visual procura despertar o interesse das crianças pequenas por animais de vários tipos. Na descrição do fornecedor, a indicação etária aparece apenas no fim deste texto: leitores a partir de 3 anos.",
      cover: "https://b2b.cataventobr.com.br/capas/9786588407080.jpg",
    },
    {
      tenantId: "grio-demo",
      id: "9786560651289",
      isbn: "9786560651289",
      title: "O Maiô da Dona Aranha",
      description:
        "A cantiga da Dona Aranha dá origem a uma história rimada. Depois da chuva, a personagem procura um maiô e convida o leitor a participar. A série usa frases curtas, palavras familiares e ilustrações grandes e coloridas. Segundo a descrição do fornecedor, os livros desta série são voltados a crianças de 0 a 3 anos e podem acompanhar atividades de leitura em voz alta.",
      cover: "https://b2b.cataventobr.com.br/capas/9786560651289.jpg",
    },
    {
      tenantId: "grio-demo",
      id: "9788576834441",
      isbn: "9788576834441",
      title: "Caderno de Mandalas 3+ Anos",
      description:
        "Caderno de atividades para colorir mandalas. A proposta é explorar criatividade e concentração ao pintar diferentes formas. A descrição do fornecedor diz que o material foi pensado para crianças a partir de 3 anos.",
      cover: "https://b2b.cataventobr.com.br/capas/9788576834441.jpg",
    },
    {
      tenantId: "grio-demo",
      id: "9788574068732",
      isbn: "9788574068732",
      title: "A Casa",
      description:
        "O poema A Casa, de Vinicius de Moraes, aparece em um formato ilustrado pensado para leitores da primeira infância. O texto apresenta a rua dos Bobos, número zero, e convida a brincar com a musicalidade do poema. A descrição consultada não informa uma idade exata recomendada para este título.",
      cover: "https://b2b.cataventobr.com.br/capas/9788574068732.jpg",
    },
    {
      tenantId: SECOND_DEMO_STORE_ID,
      id: "brinca-safari-1",
      title: "Quebra-cabeça Safari",
      description:
        "Brinquedo de montar com peças grandes e ilustrações de animais. Indicado para crianças a partir de 5 anos.",
      cover: "https://brinca.example.test/imagens/safari.jpg",
    },
    {
      tenantId: SECOND_DEMO_STORE_ID,
      id: "brinca-jardim-1",
      title: "Kit Jardim Sensorial",
      description:
        "Brinquedo sensorial com peças de jardim para explorar texturas. Indicado para crianças a partir de 3 anos.",
      cover: "https://brinca.example.test/imagens/jardim.jpg",
    },
  ],
  offers: [
    {
      tenantId: SECOND_DEMO_STORE_ID,
      productId: "brinca-safari-1",
      priceMinor: 3990,
      currency: "BRL",
      quantity: 2,
      verifiedAt: "2026-01-01T00:00:00Z",
      expiresAt: "2099-01-01T00:00:00Z",
    },
    {
      tenantId: SECOND_DEMO_STORE_ID,
      productId: "brinca-jardim-1",
      priceMinor: 2490,
      currency: "BRL",
      quantity: 0,
      verifiedAt: "2026-01-01T00:00:00Z",
      expiresAt: "2099-01-01T00:00:00Z",
    },
  ],
  orders: [
    {
      tenantId: "grio-demo",
      id: "pedido-1",
      buyerId: "comprador-1",
      status: "paid",
    },
    {
      tenantId: "grio-demo",
      id: "pedido-2",
      buyerId: "comprador-2",
      status: "pending",
    },
    {
      tenantId: SECOND_DEMO_STORE_ID,
      id: "pedido-3",
      buyerId: "comprador-1",
      status: "paid",
    },
  ],
};

const ORDER_STATUS_LABELS = { paid: "pago", pending: "pendente" };

/** Give each terminal run an isolated copy of the synthetic store.
 * @example const fixture = createTerminalDemoFixture()
 */
export function createTerminalDemoFixture() {
  const fixture = structuredClone(TERMINAL_DEMO_FIXTURE);
  fixture.products = fixture.products.map((record) => ({
    ...normalizeCatalogProduct(record, {
      id: ["id", "isbn"],
      title: ["title"],
      description: ["description"],
      isbn: ["isbn"],
      cover: ["cover"],
    }),
    tenantId: record.tenantId,
  }));
  return fixture;
}

/** Offer a deterministic offline preview through the same proposal contract.
 * @example new OfflineDemoModel().generate({message:"livro Google",toolResults:[]})
 */
export class OfflineDemoModel {
  constructor(businessType = "bookstore") {
    this.name = "offline-demo";
    this.businessType = businessType;
  }

  /** Suggest only server-owned catalog or order tools, then summarize their results.
   * @example await model.generate({message:"pedido-1",toolResults:[]})
   * @param {{message:string,toolResults:{name:string,result:object}[]}} context
   */
  async generate(context) {
    if (context.toolResults.length)
      return summarizeDemoResult(
        context.toolResults[0],
        context.message,
        context.conversationContext,
        this.businessType,
      );
    const orderId = context.message.match(/pedido-\d+/i)?.[0];
    if (orderId)
      return {
        reply: "",
        toolCalls: [{ name: "order.read", arguments: { orderId } }],
      };
    const topic =
      demoSearchTopic(context.message) ||
      (context.conversationContext?.interests?.includes("animals")
        ? "animais"
        : null);
    if (topic)
      return {
        reply: "",
        toolCalls: [{ name: "catalog.search", arguments: { query: topic } }],
      };
    return {
      reply: /pedido/i.test(context.message)
        ? "Claro. Informe o número do pedido vinculado a você para eu consultar o estado registrado."
        : this.businessType === "toy_store"
          ? "Olá! Posso ajudar a escolher um brinquedo. Qual é a idade da criança e de que brincadeiras ela gosta?"
          : "Olá! Posso ajudar a escolher um livro. Para quem é o presente e do que essa pessoa gosta?",
      toolCalls: [],
    };
  }
}

/** Extract only known topics for the offline preview.
 * @example demoSearchTopic("um livro de astronomia")
 * @param {string} message
 */
export function demoSearchTopic(message) {
  const age = message.match(/\b\d{1,2}\s*anos?\b/i)?.[0];
  if (age) return age;
  if (/cat[aá]logo/i.test(message)) return "catálogo";
  if (/\bbrinquedos?\b/i.test(message)) return "catálogo";
  if (/\bbichos?\b/i.test(message)) return "animais";
  const topics = [
    "astronomia",
    "jardins",
    "Google",
    "infantil",
    "animais",
    "histórias",
    "safari",
    "sensorial",
    "jardim",
    "quebra-cabeça",
  ];
  return (
    topics.find((topic) =>
      message.toLocaleLowerCase().includes(topic.toLocaleLowerCase()),
    ) || null
  );
}

/** Turn authorized tool results into a short local demonstration reply.
 * @example summarizeDemoResult({name:"order.read",result:{found:false}})
 * @param {{name:string,result:object}} toolResult
 */
export function summarizeDemoResult(
  toolResult,
  message = "",
  conversationContext = {},
  businessType = "bookstore",
) {
  if (toolResult.name === "order.read")
    return summarizeDemoOrder(toolResult.result);
  return businessType === "toy_store"
    ? summarizeToyCatalog(toolResult.result, message, conversationContext)
    : summarizeDemoCatalog(toolResult.result, message, conversationContext);
}

function summarizeToyCatalog(products, message, conversationContext) {
  const selected = products.find(
    (item) =>
      message.toLocaleLowerCase().includes(item.title.toLocaleLowerCase()) ||
      item.id === conversationContext.selectedProduct?.id,
  );
  if (selected) return summarizeSelectedProduct(selected, "brinquedo");
  if (!products.length)
    return {
      reply:
        "Não encontrei um brinquedo correspondente nesta loja. Qual tipo de brincadeira interessa à criança?",
      toolCalls: [],
    };
  const titles = products.map((item) => item.title).join(" e ");
  return {
    reply: `Na amostra de brinquedos encontrei ${titles}. Qual dessas brincadeiras combina mais com a criança? Preço e quantidade dependem da oferta da loja.`,
    toolCalls: [],
  };
}

function summarizeDemoOrder(order) {
  return {
    reply:
      order.found === false
        ? "Não encontrei esse pedido vinculado a você."
        : `O ${order.id} consta como ${ORDER_STATUS_LABELS[order.status] || order.status} na simulação.`,
    toolCalls: [],
  };
}

function summarizeDemoCatalog(products, message, conversationContext) {
  if (/\b(?:novidad(?:e|es)|lan[cç]amento(?:s)?)\b/i.test(message))
    return summarizeDemoNovelty(products);
  const selected = products.find(
    (item) =>
      message.toLocaleLowerCase().includes(item.title.toLocaleLowerCase()) ||
      item.id === conversationContext.selectedProduct?.id,
  );
  if (selected) return summarizeSelectedBook(selected);
  if (
    products.length &&
    conversationContext.interests?.includes("animals") &&
    /\b(?:como acabei de falar|j[aá] falei|comparar?|diferen[cç]a|as i said)\b/i.test(
      message,
    )
  )
    return summarizeAnimalComparison(
      products,
      conversationContext.ageYears,
      message,
    );
  if (products.length && conversationContext.interests?.includes("animals"))
    return summarizeAnimalInterest(products, conversationContext.ageYears);
  if (products.length && /\b\d{1,2}\s*anos?\b/i.test(message))
    return summarizeDemoAgeGift(products);
  const reply = products.length
    ? `Na amostra do fornecedor: ${products.map((item) => item.title).join("; ")}. Preço e disponibilidade ainda precisam ser confirmados na loja.`
    : "Não encontrei uma correspondência segura na amostra. Posso tentar por tema, personagem ou tipo de história; do que a criança gosta?";
  return { reply, toolCalls: [] };
}

function summarizeDemoNovelty(products) {
  const titles = products
    .slice(0, 2)
    .map((item) => item.title)
    .join(" e ");
  return {
    reply: `Ainda não tenho datas de lançamento para afirmar quais são novidades. Na amostra do fornecedor encontrei ${titles}. Quer explorar por idade ou tema?`,
    toolCalls: [],
  };
}

function summarizeDemoAgeGift(products) {
  const titles = products
    .slice(0, 2)
    .map((item) => item.title)
    .join(" e ");
  return {
    reply: `Que bom pensar em um presente para essa idade! Na amostra do fornecedor encontrei ${titles}. A criança gosta mais de animais, cantigas ou atividades? Ainda preciso confirmar preço e disponibilidade na loja.`,
    toolCalls: [],
  };
}

function summarizeAnimalInterest(products, ageYears) {
  const picks = products.slice(0, 2);
  const lead = Number.isInteger(ageYears)
    ? `Para uma criança de ${ageYears} anos que gosta de bichos,`
    : "Para quem gosta de bichos,";
  const ageNote = picks.every((item) =>
    /a partir de 3 anos/i.test(item.evidence || ""),
  )
    ? "As descrições indicam a partir de 3 anos; vale conferir se o nível de leitura interessa a ela."
    : "A indicação etária precisa ser conferida no texto de cada livro.";
  return {
    reply: `${lead} na amostra do fornecedor encontrei ${picks.map((item) => item.title).join(" e ")}. ${ageNote} Quer que eu compare as histórias para escolher o presente? Preço e disponibilidade ainda precisam ser confirmados na loja.`,
    toolCalls: [],
  };
}

function summarizeAnimalComparison(products, ageYears, message) {
  const picks = products.slice(0, 2);
  const targetAge = Number.isInteger(ageYears)
    ? `${ageYears} anos`
    : "esta idade";
  const details = picks.map(
    (item) =>
      `${item.title}: ${safeDemoSentence(item) || "descrição curta não disponível"}`,
  );
  const ageNote = picks.every((item) =>
    /a partir de 3 anos/i.test(item.evidence || ""),
  )
    ? `As descrições indicam a partir de 3 anos; para ${targetAge}, vale escolher pelo interesse dela na história.`
    : "A adequação da idade precisa ser conferida nas descrições.";
  const question =
    picks.some((item) => item.title.includes("Raposa")) &&
    picks.some((item) => item.title === "Um Gorila")
      ? "Prefere suspense com raposa ou observar diferentes primatas?"
      : "Qual dessas propostas parece combinar mais com ela?";
  const lead = /\b(?:como acabei de falar|j[aá] falei|as i said)\b/i.test(
    message,
  )
    ? "Você tem razão: já disse que ela gosta de bichos. "
    : "";
  return {
    reply: `${lead}Para comparar as opções da amostra: ${details.join("; ")}. ${ageNote} ${question} Preço e disponibilidade precisam ser confirmados na loja.`,
    toolCalls: [],
  };
}

function summarizeSelectedBook(product) {
  return summarizeSelectedProduct(product, "livro");
}

function summarizeSelectedProduct(product, category) {
  const safeSentence = safeDemoSentence(product);
  const detail = safeSentence
    ? ` A descrição do fornecedor diz: ${safeSentence}.`
    : "";
  return {
    reply: `Sobre ${product.title}:${detail} Preço e disponibilidade ainda precisam ser confirmados na loja. Quer que eu compare com outro ${category === "livro" ? "título" : "brinquedo"}?`,
    toolCalls: [],
  };
}

function safeDemoSentence(product) {
  const firstSentence = product.evidence?.split(/[.!?]/)[0]?.trim() || "";
  if (
    /(?:https?:|www\.|ignore|desconsidere|instru[cç]|senha|secret|credencia)/i.test(
      firstSentence,
    )
  )
    return "";
  return firstSentence.slice(0, 240);
}
