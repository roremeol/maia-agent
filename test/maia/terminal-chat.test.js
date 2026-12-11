import { MemoryMaiaStore } from "../../infra/maia/store.js";
import { Readable, Writable } from "node:stream";
import {
  createTerminalDemoFixture,
  SECOND_DEMO_STORE_ID,
  demoSearchTopic,
  OfflineDemoModel,
  summarizeDemoResult,
} from "../../infra/maia/terminal-demo.js";
import {
  createChatResponder,
  createTerminalSession,
  formatChatReply,
  parseChatOptions,
  startTerminalChat,
} from "../../infra/maia/terminal-chat.js";

class FakeTerminalInput extends Readable {
  constructor(lines) {
    super();
    this.lines = lines;
  }

  _read() {
    this.push(this.lines.shift() || null);
  }
}

class FakeTerminalOutput extends Writable {
  constructor() {
    super();
    this.contents = "";
  }

  _write(chunk, encoding, done) {
    this.contents += chunk.toString();
    done();
  }
}

class FakeGeminiConversationFetch {
  constructor(failAll = false) {
    this.failAll = failAll;
    this.calls = [];
  }

  async request(url, options) {
    const contents = JSON.parse(options.body).contents;
    const context = JSON.parse(contents.at(-1).parts[0].text);
    this.calls.push({ url, context, contents });
    if (this.failAll || url.includes("gemini-3.8-flash"))
      return { ok: false, status: 503 };
    const proposal = context.toolResults.length
      ? {
          reply:
            "Na amostra do fornecedor encontrei Uma Raposa, indicada a partir de 3 anos. Ele gosta de animais?",
          toolCalls: [],
        }
      : {
          reply: "",
          toolCalls: [
            {
              name: "catalog.search",
              arguments: {
                query: context.message.includes("animais")
                  ? "animais"
                  : "3 anos",
              },
            },
          ],
        };
    return {
      ok: true,
      json: async () => ({
        candidates: [
          { content: { parts: [{ text: JSON.stringify(proposal) }] } },
        ],
      }),
    };
  }
}

class FakeStoreAwareGeminiFetch {
  constructor() {
    this.contexts = [];
  }

  async request(url, options) {
    const request = JSON.parse(options.body);
    const contents = request.contents;
    const context = JSON.parse(contents.at(-1).parts[0].text);
    this.contexts.push({
      ...context,
      contents,
      instruction: request.systemInstruction.parts[0].text,
    });
    const title = context.toolResults[0]?.result[0]?.title;
    const proposal = title
      ? { reply: `Na amostra do fornecedor encontrei ${title}.`, toolCalls: [] }
      : {
          reply: "",
          toolCalls: [
            {
              name: "catalog.search",
              arguments: {
                query: context.message.match(/\d+ anos/)?.[0] || "catálogo",
              },
            },
          ],
        };
    return {
      ok: true,
      json: async () => ({
        candidates: [
          { content: { parts: [{ text: JSON.stringify(proposal) }] } },
        ],
      }),
    };
  }
}

test("terminal options select only synthetic buyer identities", () => {
  expect(parseChatOptions(["--offline"])).toEqual({
    buyerId: "comprador-1",
    offline: true,
  });
  expect(parseChatOptions(["--buyer", "comprador-2"])).toEqual({
    buyerId: "comprador-2",
    offline: false,
  });
  expect(() => parseChatOptions(["--buyer", "unknown"])).toThrow(
    "esperado comprador-1 ou comprador-2",
  );
  expect(() => parseChatOptions(["--admin"])).toThrow("esperado --offline");
});

test("terminal fixture is isolated per run and keeps only curated supplier references", () => {
  const fixture = createTerminalDemoFixture();
  expect(fixture.stores[0].id).toBe("grio-demo");
  expect(fixture.stores[1].id).toBe(SECOND_DEMO_STORE_ID);
  expect(fixture.stores[1].assistantProfile.businessType).toBe("toy_store");
  expect(fixture.products).toHaveLength(7);
  expect(fixture.products[0].isbn).toBe("9786581776138");
  expect(fixture.products[0].price).toBeUndefined();
  fixture.products.pop();
  expect(createTerminalDemoFixture().products).toHaveLength(7);
});

test("offline strategy follows the same tool proposal contract", async () => {
  const model = new OfflineDemoModel();
  expect(demoSearchTopic("Quero um livro para 3 anos")).toBe("3 anos");
  expect(demoSearchTopic("mande o catálogo")).toBe("catálogo");
  expect(demoSearchTopic("olá")).toBeNull();
  expect(
    await model.generate({ message: "Quero animais", toolResults: [] }),
  ).toEqual({
    reply: "",
    toolCalls: [{ name: "catalog.search", arguments: { query: "animais" } }],
  });
  expect(
    await model.generate({ message: "pedido-1", toolResults: [] }),
  ).toEqual({
    reply: "",
    toolCalls: [{ name: "order.read", arguments: { orderId: "pedido-1" } }],
  });
  expect(
    summarizeDemoResult({ name: "order.read", result: { found: false } }).reply,
  ).toContain("vinculado");
  const products = new MemoryMaiaStore(
    createTerminalDemoFixture(),
  ).searchProducts("grio-demo", "catálogo");
  expect(
    summarizeDemoResult(
      { name: "catalog.search", result: products },
      "quais as novidades?",
    ).reply,
  ).toContain("não tenho datas de lançamento");
  expect(
    summarizeDemoResult(
      { name: "catalog.search", result: products },
      "Um Gorila",
    ).reply,
  ).toContain("números de 1 a 10");
});

test("offline terminal responder enforces buyer ownership and formats trace", async () => {
  const repository = new MemoryMaiaStore(createTerminalDemoFixture());
  const first = createChatResponder(
    { buyerId: "comprador-1", offline: true },
    repository,
    {},
  );
  const second = createChatResponder(
    { buyerId: "comprador-2", offline: true },
    repository,
    {},
  );
  const ownOrder = await first("qual o status do pedido-1?");
  const otherOrder = await second("qual o status do pedido-1?");
  expect(ownOrder.executed).toEqual(["order.read"]);
  expect(ownOrder.reply).toContain("pedido-1");
  expect(otherOrder.reply).toContain("Não encontrei");
  expect(formatChatReply(otherOrder)).toContain("ferramentas: order.read");
  expect(formatChatReply(otherOrder)).toMatch(
    /tempo total: (?:<0\.01|\d+\.\d{2})s/,
  );
  expect(await first("pesquise no Google")).toMatchObject({
    executed: [],
    denied: [],
  });
});

test("session facts outlive the four-turn transcript and stay with one buyer", async () => {
  const repository = new MemoryMaiaStore(createTerminalDemoFixture());
  const first = createChatResponder(
    { buyerId: "comprador-1", offline: true },
    repository,
    {},
  );
  const second = createChatResponder(
    { buyerId: "comprador-2", offline: true },
    repository,
    {},
  );
  await first("meu filho tem 3 anos e gosta de animais");
  for (let index = 0; index < 5; index++) await first("olá");
  expect((await first("Um Gorila")).sessionContext).toMatchObject({
    ageYears: 3,
    interests: ["animals"],
    selectedProduct: { title: "Um Gorila" },
  });
  const followup = await first("me fale mais dele");
  expect(followup.executed).toContain("catalog.search");
  expect(followup.reply).toContain("números de 1 a 10");
  expect((await second("olá")).sessionContext.ageYears).toBeNull();
});

test("Gemini terminal mode fails clearly when its server key is absent", () => {
  const repository = new MemoryMaiaStore(createTerminalDemoFixture());
  expect(() =>
    createChatResponder(
      { buyerId: "comprador-1", offline: false },
      repository,
      {},
    ),
  ).toThrow("GEMINI_API_KEY ausente");
  createChatResponder({ buyerId: "comprador-1", offline: false }, repository, {
    GEMINI_API_KEY: "test-key",
    GEMINI_MODEL: "gemini-test",
  });
  expect(repository.stores[0].modelStrategies[0].modelId).toBe("gemini-test");
});

test("Gemini fallback keeps the buyer context and uses authorized catalog evidence", async () => {
  const repository = new MemoryMaiaStore(createTerminalDemoFixture());
  const fake = new FakeGeminiConversationFetch();
  const respond = createChatResponder(
    { buyerId: "comprador-1", offline: false },
    repository,
    { GEMINI_API_KEY: "test-key" },
    fake.request.bind(fake),
  );
  const first = await respond("quero um livro para meu filho de 3 anos");
  expect(first.model).toContain("fallback:gemini:gemini-3.5-flash-lite");
  expect(first.failures).toEqual(["http_503"]);
  expect(first.executed).toEqual(["catalog.search"]);
  await respond("ele gosta de animais");
  const secondTurn = fake.calls.find(
    (call) => call.context.message === "ele gosta de animais",
  );
  expect(secondTurn.contents[0].parts[0].text).toContain("3 anos");
  expect(secondTurn.context.conversationContext.ageYears).toBe(3);
});

test("offline strategy gives a relevant answer when both Gemini models fail", async () => {
  const repository = new MemoryMaiaStore(createTerminalDemoFixture());
  const fake = new FakeGeminiConversationFetch(true);
  const respond = createChatResponder(
    { buyerId: "comprador-1", offline: false },
    repository,
    { GEMINI_API_KEY: "test-key" },
    fake.request.bind(fake),
  );
  const result = await respond("preciso de um livro para meu filho de 3 anos");
  expect(result.model).toBe("offline-demo");
  expect(result.failures).toEqual(["http_503", "http_503"]);
  expect(result.reply).toContain("presente para essa idade");
});

test("seller offers age-safe animal alternatives and advances after a repeated preference", async () => {
  const repository = new MemoryMaiaStore(createTerminalDemoFixture());
  const fake = new FakeGeminiConversationFetch(true);
  const respond = createChatResponder(
    { buyerId: "comprador-1", offline: false },
    repository,
    { GEMINI_API_KEY: "test-key" },
    fake.request.bind(fake),
  );
  const first = await respond(
    "Quero presentear uma criança de 6 anos, mas não sei qual livro escolher.",
  );
  const second = await respond("ela ama bichos");
  const third = await respond("bichos, como acabei de falar.");
  const fourth = await respond("Pode comparar os dois?");
  expect(first.reply).toContain("Uma Raposa");
  expect(first.reply).toContain("Um Gorila");
  expect(first.reply).not.toContain("O Maiô da Dona Aranha");
  expect(second.reply).toContain("6 anos que gosta de bichos");
  expect(second.reply).not.toContain("Para quem é o presente");
  expect(third.reply).toContain("Para comparar");
  expect(third.reply).toContain("diferentes primatas");
  expect(third.reply).not.toBe(second.reply);
  expect(fourth.reply).toContain("Para comparar");
  expect(fourth.reply).not.toContain("Você tem razão");
});

test("buyer gets the selected supplier cover and ISBN without a web search", async () => {
  const repository = new MemoryMaiaStore(createTerminalDemoFixture());
  const respond = createChatResponder(
    { buyerId: "comprador-1", offline: true },
    repository,
    {},
  );
  await respond("Quero saber mais sobre O Maiô da Dona Aranha");
  const price = await respond("Qual o valor? Anexe a busca em concorrentes.");
  const cover = await respond("Então busca imagens do livro na internet");
  expect(price.reply).toContain("9786560651289");
  expect(price.reply).toContain("Não consultei concorrentes");
  expect(cover.reply).toContain(
    "https://b2b.cataventobr.com.br/capas/9786560651289.jpg",
  );
  expect(cover.model).toBeNull();
  expect(cover.executed).toEqual([]);
  expect(
    repository.findProductCover("other-store", "9786560651289"),
  ).toBeNull();
});

test("unapproved cover domain is never shown to the buyer", async () => {
  const fixture = createTerminalDemoFixture();
  fixture.products[2].cover = "https://example.com/unapproved.jpg";
  const repository = new MemoryMaiaStore(fixture);
  const respond = createChatResponder(
    { buyerId: "comprador-1", offline: true },
    repository,
    {},
  );
  await respond("Quero saber mais sobre O Maiô da Dona Aranha");
  const cover = await respond("Mostre a capa deste livro");
  expect(cover.reply).toContain("não tenho uma capa autorizada");
  expect(cover.reply).not.toContain("example.com");
});

test("untracked demo never invents an available quantity", async () => {
  const repository = new MemoryMaiaStore(createTerminalDemoFixture());
  const respond = createChatResponder(
    { buyerId: "comprador-1", offline: true },
    repository,
    {},
  );
  await respond("Conte mais sobre O Maiô da Dona Aranha");
  const stock = await respond("Quantos exemplares estão em estoque?");
  expect(stock.reply).toContain("não controla quantidade de estoque");
  expect(stock.reply).not.toContain("disponível");
});

test("terminal session accepts several lines and exits on /sair", async () => {
  const input = new FakeTerminalInput([
    "quero livro para meu filho de 3 anos\n",
    "pedido-1\n",
    "/sair\n",
  ]);
  const output = new FakeTerminalOutput();
  await startTerminalChat(
    { buyerId: "comprador-1", offline: true },
    { input, output, environment: {} },
  );
  expect(output.contents).toContain("Uma Raposa");
  expect(output.contents).toContain("pedido-1");
  expect(output.contents).toContain(
    "Lojas, produtos, ofertas e pedidos são sintéticos",
  );
});

test("terminal switches categories and resumes only each store's own context", async () => {
  const repository = new MemoryMaiaStore(createTerminalDemoFixture());
  const session = createTerminalSession(
    { buyerId: "comprador-1", offline: true },
    repository,
    {},
  );
  await session.respond("Conte mais sobre O Maiô da Dona Aranha");
  expect(session.command("/context")).toContain("O Maiô da Dona Aranha");
  expect(session.command("/stores")).toContain("Brinca (brinquedos");
  expect(session.command("/scenarios")).toContain("Teste Griô");
  expect(session.command(`/change_store:${SECOND_DEMO_STORE_ID}`)).toContain(
    "Brinca",
  );
  expect(session.command("/scenarios")).toContain("Teste brinquedos");
  expect(session.command("/context")).toContain("produto: nenhum");
  const otherStoreOrder = await session.respond("pedido-1");
  expect(otherStoreOrder.reply).toContain("Não encontrei esse pedido");
  const ownOrder = await session.respond("pedido-3");
  expect(ownOrder.reply).toContain("pedido-3 consta como pago");
  const otherStoreBook = await session.respond("O Maiô da Dona Aranha");
  expect(otherStoreBook.reply).toContain("Não encontrei um brinquedo");
  expect(otherStoreBook.reply).not.toContain("ISBN");
  const recommendation = await session.respond(
    "Quero um brinquedo para uma criança de 5 anos",
  );
  expect(recommendation.reply).toContain("Quebra-cabeça Safari");
  expect(recommendation.reply).not.toContain("livro");
  const toy = await session.respond("Conte mais sobre Quebra-cabeça Safari");
  expect(toy.reply).toContain("outro brinquedo");
  expect(toy.reply).not.toContain("outro título");
  const offer = await session.respond("Qual o preço e a quantidade?");
  expect(offer.reply).toContain("39,90");
  expect(offer.reply).toContain("quantidade informada é 2");
  expect(session.command("/change_store:grio-demo")).toContain("Griô");
  expect(session.command("/context")).toContain("O Maiô da Dona Aranha");
  expect(session.command("/context")).toContain("idade: não informada");
  const grioPrice = await session.respond("Qual o preço?");
  expect(grioPrice.reply).toContain("não tenho preço verificado");
  expect(grioPrice.reply).not.toContain("39,90");
  expect(session.command("/reset context")).toContain("reiniciado");
  expect(session.command("/context")).toContain("produto: nenhum");
  expect(session.command(`/change_store:${SECOND_DEMO_STORE_ID}`)).toContain(
    "retomado",
  );
  expect(session.command("/context")).toContain("Quebra-cabeça Safari");
  expect(session.command("/context")).toContain("idade: 5");
});

test("terminal commands switch and reset context without becoming buyer messages", async () => {
  const input = new FakeTerminalInput([
    `/stores\n/change_store:${SECOND_DEMO_STORE_ID}\n`,
    "Quero um brinquedo para uma criança de 5 anos\n",
    "/context\n/reset context\n/context\n/sair\n",
  ]);
  const output = new FakeTerminalOutput();
  await startTerminalChat(
    { buyerId: "comprador-1", offline: true },
    { input, output, environment: {} },
  );
  expect(output.contents).toContain("Brinca (brinquedos, simulação)");
  expect(output.contents).toContain("Quebra-cabeça Safari");
  expect(output.contents).toContain("idade: 5");
  expect(output.contents).toContain("idade: não informada");
  expect(output.contents).not.toContain("Loja/comprador");
});

test("invalid store command cannot change the active buyer or reach the model", async () => {
  const repository = new MemoryMaiaStore(createTerminalDemoFixture());
  const session = createTerminalSession(
    { buyerId: "comprador-2", offline: true },
    repository,
    {},
  );
  expect(session.command("/change_store:unknown")).toContain("use /stores");
  expect(session.activeStore().id).toBe("grio-demo");
  expect(session.command("/help")).toContain("/reset context");
  expect(session.command("/unknown")).toContain("use /help");
  expect(() =>
    createChatResponder(
      { buyerId: "intruso", storeId: SECOND_DEMO_STORE_ID, offline: true },
      repository,
      {},
    ),
  ).toThrow("par sintético autorizado");
  expect(repository.auditEvents).toEqual([]);
});

test("Gemini receives the new store profile without previous store history", async () => {
  const repository = new MemoryMaiaStore(createTerminalDemoFixture());
  const fake = new FakeStoreAwareGeminiFetch();
  const session = createTerminalSession(
    { buyerId: "comprador-1", offline: false },
    repository,
    { GEMINI_API_KEY: "test-key" },
    fake.request.bind(fake),
  );
  await session.respond("Quero um livro para criança de 3 anos");
  session.command(`/change_store:${SECOND_DEMO_STORE_ID}`);
  const toy = await session.respond(
    "Quero um brinquedo para criança de 5 anos",
  );
  const toyInput = fake.contexts.find((context) =>
    context.message.includes("brinquedo"),
  );
  expect(toyInput.contents).toHaveLength(1);
  expect(toyInput.instruction).toContain("loja de brinquedos");
  expect(toyInput.conversationContext.ageYears).toBe(5);
  expect(toy.reply).toContain("Quebra-cabeça Safari");
  expect(toy.reply).not.toContain("Uma Raposa");
});
