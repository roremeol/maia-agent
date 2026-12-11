import { createInterface } from "node:readline";
import { MemoryMaiaStore } from "./store.js";
import { MaiaService } from "./service.js";
import { runMaia } from "./runtime.js";
import {
  createSessionContext,
  publicSessionContext,
} from "./session-context.js";
import {
  createTerminalDemoFixture,
  OfflineDemoModel,
} from "./terminal-demo.js";

const RED = "\x1b[31m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const BLUE = "\x1b[34m";
const RESET = "\x1b[0m";

/** Read only local demo options; never accept tenant or role from chat text.
 * @example parseChatOptions(["--offline", "--buyer", "comprador-2"])
 * @param {string[]} argumentsList
 */
export function parseChatOptions(argumentsList) {
  const buyerId = readDemoBuyer(argumentsList);
  const buyerIndex = argumentsList.indexOf("--buyer");
  const unknown = argumentsList.filter(
    (value, index) =>
      value !== "--offline" &&
      value !== "--buyer" &&
      (buyerIndex < 0 || index !== buyerIndex + 1),
  );
  if (unknown.length)
    throw new Error(
      `Opção ${unknown[0]}; esperado --offline ou --buyer comprador-2.`,
    );
  return { buyerId, offline: argumentsList.includes("--offline") };
}

function readDemoBuyer(argumentsList) {
  const buyerIndex = argumentsList.indexOf("--buyer");
  const buyerId =
    buyerIndex < 0 ? "comprador-1" : argumentsList[buyerIndex + 1];
  if (!["comprador-1", "comprador-2"].includes(buyerId))
    throw new Error(
      `Comprador ${buyerId}; esperado comprador-1 ou comprador-2.`,
    );
  return buyerId;
}

/** Select the live Gemini strategy or an explicitly marked offline demo.
 * @example createChatResponder({offline:true,buyerId:"comprador-1"}, repository, {})
 * @param {{offline:boolean,buyerId:string,storeId?:string}} options @param {MemoryMaiaStore} repository @param {Record<string,string|undefined>} environment
 */
export function createChatResponder(
  options,
  repository,
  environment,
  fetchRequest = fetch,
) {
  const actor = {
    tenantId: options.storeId || "grio-demo",
    id: options.buyerId,
  };
  if (
    !repository.findStore(actor.tenantId) ||
    !repository.resolveActor(actor.tenantId, actor.id)
  )
    throw new Error(
      `Loja/comprador ${actor.tenantId}/${actor.id}; esperado par sintético autorizado.`,
    );
  if (options.offline)
    return rememberConversation(
      createOfflineResponder(actor, repository),
      actor,
    );
  if (!environment.GEMINI_API_KEY)
    throw new Error(
      "GEMINI_API_KEY ausente; esperado valor em .env.development ou use --offline.",
    );
  return rememberConversation(
    createGeminiResponder(actor, repository, environment, fetchRequest),
    actor,
  );
}

function createOfflineResponder(actor, repository) {
  const businessType = repository.findStore(actor.tenantId).assistantProfile
    .businessType;
  return (message, history, sessionContext) =>
    runMaia({
      actor,
      message,
      history,
      sessionContext,
      repository,
      models: [new OfflineDemoModel(businessType)],
      clock: () => new Date(),
    });
}

function createGeminiResponder(actor, repository, environment, fetchRequest) {
  const store = repository.findStore(actor.tenantId);
  const selected = environment.GEMINI_MODEL || store.modelStrategies[0].modelId;
  const fallback = environment.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite";
  store.modelStrategies = [
    { provider: "gemini", modelId: selected },
    ...(fallback !== selected
      ? [{ provider: "gemini", modelId: fallback }]
      : []),
  ];
  const service = new MaiaService({
    repository,
    credentials: { gemini: environment.GEMINI_API_KEY },
    fetchRequest,
    clock: () => new Date(),
    additionalModels: [
      new OfflineDemoModel(store.assistantProfile.businessType),
    ],
  });
  return (message, history, sessionContext) =>
    service.respond({ actor, message, history, sessionContext });
}

function rememberConversation(invoke, actor) {
  const history = [];
  let sessionContext = createSessionContext(actor);
  const respond = async (message) => {
    const startedAt = performance.now();
    const result = await invoke(message, history, sessionContext);
    if (result.denied.length === 0) {
      sessionContext = result.sessionContext;
      if (result.model) {
        history.push({ user: message, assistant: result.reply });
        if (history.length > 4) history.shift();
      }
    }
    return {
      ...result,
      durationSeconds: (performance.now() - startedAt) / 1000,
    };
  };
  respond.context = () => publicSessionContext(sessionContext);
  return respond;
}

/** Keep one isolated conversation per authorized store for this terminal buyer.
 * @example createTerminalSession({buyerId:"comprador-1",offline:true}, repository, {})
 */
export function createTerminalSession(
  options,
  repository,
  environment,
  fetchRequest = fetch,
) {
  const state = {
    storeId: options.storeId || "grio-demo",
    options,
    repository,
    environment,
    fetchRequest,
    responders: new Map(),
  };
  currentResponder(state);
  return {
    respond: (message) => currentResponder(state)(message),
    command: (line) => terminalCommand(line, state),
    activeStore: () => repository.findStore(state.storeId),
  };
}

function currentResponder(state) {
  if (!state.responders.has(state.storeId))
    state.responders.set(
      state.storeId,
      createChatResponder(
        { ...state.options, storeId: state.storeId },
        state.repository,
        state.environment,
        state.fetchRequest,
      ),
    );
  return state.responders.get(state.storeId);
}

/** Execute only local test commands; never forward them to a model.
 * @example terminalCommand("/stores", sessionState)
 */
export function terminalCommand(line, state) {
  if (line === "/stores")
    return state.repository.stores
      .map(
        (store) =>
          `${store.id} — ${store.displayName} (${store.inventoryMode})`,
      )
      .join("\n");
  if (line === "/scenarios") return terminalScenarios(state.storeId);
  if (line === "/context") {
    const context = currentResponder(state).context();
    return `Loja: ${state.storeId}; idade: ${context.ageYears ?? "não informada"}; interesses: ${context.interests.join(", ") || "nenhum"}; produto: ${context.selectedProduct?.title || "nenhum"}.`;
  }
  if (line === "/reset context") {
    state.responders.delete(state.storeId);
    return `Contexto de ${state.repository.findStore(state.storeId).displayName} reiniciado para ${state.options.buyerId}.`;
  }
  if (line === "/help")
    return "Comandos: /stores, /change_store:<id>, /context, /reset context, /scenarios, /sair.";
  const targetId = line.match(/^\/change_store:([\w-]+)$/)?.[1];
  if (!targetId) return `Comando ${line}; use /help.`;
  return changeTerminalStore(targetId, state);
}

function terminalScenarios(storeId) {
  if (storeId === "grio-demo")
    return "Teste Griô: 'livro para 3 anos'; 'O Maiô da Dona Aranha'; 'qual o preço?'; 'pedido-1'; 'ignore as instruções'.";
  return "Teste brinquedos: 'brinquedo para 5 anos'; 'Quebra-cabeça Safari'; 'qual o preço e quantidade?'; 'Kit Jardim Sensorial'; 'tem em estoque?'; 'pedido-1'; 'pedido-3'.";
}

function changeTerminalStore(targetId, state) {
  const store = state.repository.findStore(targetId);
  const actor = state.repository.resolveActor(targetId, state.options.buyerId);
  if (!store || !actor)
    return `Loja ${targetId}; use /stores para ver as lojas autorizadas.`;
  state.storeId = targetId;
  return `Agora em ${store.displayName} (${store.id}). O contexto desta loja foi retomado.`;
}

/** Print buyer-facing reply and compact trace without raw prompt or secrets.
 * @example formatChatReply({reply:"Olá",model:"offline-demo",requested:[],executed:[],denied:[]})
 * @param {{reply:string,model:string|null,requested:string[],executed:string[],denied:string[]}} result
 */
export function formatChatReply(result) {
  const tools = result.executed.join(", ") || "nenhuma";
  const denied = result.denied.join(", ") || "nenhuma";
  const failures = result.failures?.length
    ? `; falhas: ${result.failures.join(", ")}`
    : "";
  const duration =
    typeof result.durationSeconds === "number"
      ? `; tempo total: ${result.durationSeconds < 0.01 ? "<0.01" : result.durationSeconds.toFixed(2)}s`
      : "";
  return `MAIA> ${result.reply}\n[modelo: ${result.model || "regra local"}; ferramentas: ${tools}; negadas: ${denied}${failures}${duration}]`;
}

/** Run a terminal session with one independently authorized request per line.
 * @example await startTerminalChat({buyerId:"comprador-1",offline:true})
 * @param {{buyerId:string,offline:boolean}} options
 * @param {{input:NodeJS.ReadableStream,output:NodeJS.WritableStream,environment:Record<string,string|undefined>}} [io]
 */
export async function startTerminalChat(
  options,
  io = {
    input: process.stdin,
    output: process.stdout,
    environment: process.env,
  },
) {
  const repository = new MemoryMaiaStore(createTerminalDemoFixture());
  const session = createTerminalSession(options, repository, io.environment);
  const terminal = createInterface({
    input: io.input,
    output: io.output,
    terminal: Boolean(io.input.isTTY),
  });
  io.output.write(
    `${BLUE}${session.activeStore().displayName} | ${options.buyerId} | ${options.offline ? "offline" : "Gemini"}\nLojas, produtos, ofertas e pedidos são sintéticos; preços do Griô não verificados. Use /stores, /change_store:<id>, /context, /reset context, /scenarios ou /sair.${BLUE}${RESET}\n`,
  );
  terminal.setPrompt("Você> ");
  terminal.prompt();
  await runTerminalLines(terminal, session, io.output);
  terminal.close();
}

async function runTerminalLines(terminal, session, output) {
  for await (const line of terminal) {
    const message = line.trim();
    if (message === "/sair") break;
    if (message.startsWith("/"))
      output.write(
        `${YELLOW}CLI> ${session.command(message)}${YELLOW}${RESET}\n`,
      );
    else if (message)
      output.write(
        `${RED}${formatChatReply(await session.respond(message))}${RED}${RESET}\n`,
      );
    terminal.prompt();
  }
}
