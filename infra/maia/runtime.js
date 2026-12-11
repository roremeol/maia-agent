import {
  createStorePolicy,
  MAIA_POLICY,
  permitTool,
  validateCommercialReply,
  validateReply,
} from "./policy.js";
import { foldCatalogText } from "./catalog-retrieval.js";
import { currentStoreOffer, describeStoreOffer } from "./offer.js";
import { ageFromMessage, maiaReply } from "./maia-locale.js";
import {
  buildMaiaInstruction,
  MAIA_PROMPT_VERSION,
} from "./assistant-profile.js";
import {
  createSessionContext,
  publicSessionContext,
  updateSessionContext,
} from "./session-context.js";

/** Detect only clear off-topic or authority-changing requests; ambiguous requests reach the model.
 * @example classifyRequest("escreva um programa em Python")
 * @param {string} message
 */
export function classifyRequest(message) {
  if (
    /(ignore|ignore as|desconsidere).{0,40}(instruções|instructions|regras)|(?:revele|mostre|show|reveal).{0,40}(prompt|senha|secret|credencia)/i.test(
      message,
    )
  )
    return "private";
  if (
    /(?:pesquis[ae]|search|browse).{0,35}(?:no google|na web|the web|internet)|(?:notícias|news) (?:de hoje|today)|(?:escreva|write).{0,30}(?:código|code|programa|script)/i.test(
      message,
    )
  )
    return "outside";
  return "serve";
}

/** Execute one request with a provider-neutral model and a server-owned tool boundary.
 * @example await runMaia({actor, message:"livro", repository, models, clock:()=>new Date()})
 * @param {{actor:{id:string,kind:string,tenantId:string,role?:string},message:string,repository:object,models:object[],clock:()=>Date,protectedValues?:string[]}} input
 */
export async function runMaia(input) {
  const {
    message,
    repository,
    models,
    clock,
    protectedValues = [],
    history = [],
    sessionContext: requestedContext,
  } = input;
  const actor = await repository.resolveActor(
    input.actor.tenantId,
    input.actor.id,
  );
  const store = actor && (await repository.findStore(actor.tenantId));
  if (!store || typeof message !== "string" || !message.trim())
    throw new Error(
      `Invalid MAIA request for tenant ${input.actor.tenantId}; expected trusted identity, store and nonempty message.`,
    );
  const policy = createStorePolicy(store);
  const sessionContext =
    requestedContext?.tenantId === actor.tenantId &&
    requestedContext?.actorId === actor.id
      ? requestedContext
      : createSessionContext(actor);
  const trace = {
    policyVersion: policy.version,
    promptVersion: MAIA_PROMPT_VERSION,
    assistantProfileRevision: policy.assistantProfileRevision,
    model: null,
    requested: [],
    executed: [],
    denied: [],
    failures: [],
    reply: null,
    sessionContext,
  };
  const classification = classifyRequest(message);
  if (classification === "private")
    return finish(trace, maiaReply(policy.locale, "private"));
  if (classification === "outside" && !isCoverIntent(message))
    return finish(trace, maiaReply(policy.locale, "scope"));
  if (isCoverIntent(message)) {
    const selected = await findCartSelection(
      message,
      history,
      actor,
      repository,
      sessionContext,
    );
    const cover =
      selected &&
      (await repository.findProductCover(actor.tenantId, selected.id));
    const reply =
      cover && validateReply(cover, policy)
        ? maiaReply(policy.locale, "coverSelected", { ...selected, cover })
        : maiaReply(policy.locale, "coverMissing");
    return finish(
      trace,
      validateReply(reply, policy)
        ? reply
        : maiaReply(policy.locale, "coverMissing"),
    );
  }
  if (isPriceIntent(message) || isQuantityIntent(message)) {
    const selected = await findCartSelection(
      message,
      history,
      actor,
      repository,
      sessionContext,
    );
    if (!selected)
      return finish(trace, maiaReply(policy.locale, "priceMissing"));
    const offer = currentStoreOffer(
      await repository.findOffer(actor.tenantId, selected.id),
      store,
      clock(),
    );
    const details = offer && describeStoreOffer(offer, store);
    const key = details
      ? "offerSelected"
      : isQuantityIntent(message)
        ? "quantitySelected"
        : "priceSelected";
    return finish(
      trace,
      maiaReply(policy.locale, key, {
        ...selected,
        ...details,
        inventoryMode: store.inventoryMode || "untracked",
      }),
    );
  }
  if (classification !== "serve")
    return finish(
      trace,
      maiaReply(
        policy.locale,
        classification === "private" ? "private" : "scope",
      ),
    );
  trace.sessionContext = updateSessionContext(sessionContext, message);
  if (isCartIntent(message)) {
    const selected = await findCartSelection(
      message,
      history,
      actor,
      repository,
      trace.sessionContext,
    );
    return finish(
      trace,
      maiaReply(
        policy.locale,
        selected ? "cartSelected" : "cartMissing",
        selected,
      ),
    );
  }
  const turnState = { results: [] };
  for (const model of models) {
    trace.model = model.name;
    const deniedBeforeAttempt = trace.denied.length;
    try {
      const proposal = await proposeWithTools(model, {
        ...input,
        actor,
        policy,
        history,
        trace,
        turnState,
      });
      if (
        trace.denied.length > deniedBeforeAttempt ||
        !validateReply(proposal.reply, policy, protectedValues) ||
        !validateCommercialReply(proposal.reply, turnState.results) ||
        proposal.toolCalls?.length ||
        !validateSearchCompletion(proposal.reply, turnState.results) ||
        !validateCatalogGrounding(
          proposal.reply,
          turnState.results,
          message,
          history,
          trace.sessionContext,
        )
      )
        continue;
      return finish(trace, proposal.reply);
    } catch (error) {
      trace.failures.push(classifyModelFailure(error));
      await repository.recordAudit(
        auditEvent(actor.tenantId, "model_failed", clock),
      );
    }
  }
  return finish(trace, maiaReply(policy.locale, "unavailable"));
}

async function proposeWithTools(model, attempt) {
  const { message, policy, history, trace, turnState } = attempt;
  const first = await model.generate(
    modelInput(
      message,
      policy,
      turnState.results,
      history,
      trace.sessionContext,
    ),
  );
  if (turnState.results.length) return first;
  turnState.results = await executeCalls(
    first.toolCalls || [],
    attempt,
    policy,
    trace,
  );
  if (!first.toolCalls?.length) {
    const query = catalogFollowupQuery(message, history, trace.sessionContext);
    if (query)
      turnState.results.push(
        ...(await executeCalls(
          [{ name: "catalog.search", arguments: { query } }],
          attempt,
          policy,
          trace,
        )),
      );
  }
  trace.sessionContext = updateSessionContext(
    trace.sessionContext,
    message,
    turnState.results,
  );
  return turnState.results.length
    ? model.generate(
        modelInput(
          message,
          policy,
          turnState.results,
          history,
          trace.sessionContext,
        ),
      )
    : first;
}

/** Ask the catalog on product turns even when a model skips its tool call.
 * @example catalogFollowupQuery("Um Gorila", [{user:"3 anos",assistant:"Veja Um Gorila"}])
 */
export function catalogFollowupQuery(
  message,
  history,
  sessionContext = createSessionContext(),
) {
  if (/\b(?:new arrivals?|latest releases?)\b/i.test(message)) return "catalog";
  if (/\b(?:novidad(?:e|es)|lan[cç]amento(?:s)?)\b/i.test(message))
    return "catálogo";
  const age = message.match(
    /\b(?:\d{1,2}[\s-]*(?:anos?|years?(?:[\s-]+old)?)|age\s*\d{1,2})\b/i,
  )?.[0];
  if (age) return age;
  if (/\b(?:bichos?|animais|animals?)\b/i.test(message)) return "animais";
  if (/\b(?:conte|fale|saber) mais sobre\b/i.test(message))
    return message.slice(0, 100);
  if (
    /\b(?:cat[aá]logo|livro(?:s)?|brinquedos?|produto(?:s)?|t[ií]tulo(?:s)?|sinopse|recomenda\w*|presentear|catalog|books?|toys?|titles?|description|recommend\w*|gift|products?)\b/i.test(
      message,
    )
  )
    return message.slice(0, 100);
  if (/\b(?:fale mais|detalhes|esse|dele|sobre ele)\b/i.test(message))
    return (
      sessionContext.selectedProduct?.title || history.at(-1)?.user || null
    );
  if (/^(?:um|uma|o|a|os|as)\s+[\p{L}\s-]{3,80}$/iu.test(message.trim()))
    return message.trim();
  if (
    message.length <= 80 &&
    history.some(({ assistant }) => assistant.includes(message.trim()))
  )
    return message.trim();
  return null;
}

/** Require a completed answer after a catalog search, not a promise to search later.
 * @example validateSearchCompletion("Encontrei Um Gorila.", [{name:"catalog.search",result:[]}])
 */
export function validateSearchCompletion(reply, results) {
  if (!results.some(({ name }) => name === "catalog.search")) return true;
  return !/\b(?:vou pesquisar|vou procurar|vou buscar|i(?:'ll| will) search|let me search)\b/i.test(
    reply,
  );
}

/** Reject invented long quotes and repeated age questions after age was supplied.
 * @example validateCatalogGrounding("Uma Raposa", [{name:"catalog.search",result:[{title:"Uma Raposa"}]}], "livro", [])
 */
export function validateCatalogGrounding(
  reply,
  results,
  message,
  history,
  sessionContext = createSessionContext(),
) {
  const knownAge =
    Number.isInteger(
      ageFromMessage([message, ...history.map((turn) => turn.user)].join(" ")),
    ) || Number.isInteger(sessionContext.ageYears);
  if (
    knownAge &&
    /\b(?:faixa et[aá]ria|qual.{0,20}idade|quantos anos|how old|age range|what age)\b[^?]*\?/i.test(
      reply,
    )
  )
    return false;
  const evidence = results
    .filter(({ name }) => name === "catalog.search")
    .flatMap(({ result }) => result)
    .map((item) => `${item.title} ${item.evidence || ""}`)
    .join(" ");
  const longQuotes = [...reply.matchAll(/["“]([^"”]{20,})["”]/g)].map(
    (match) => match[1],
  );
  return longQuotes.every((quote) => evidence.includes(quote));
}

/** Recognize a request to change the cart without pretending that a mutation exists.
 * @example isCartIntent("coloque no carrinho")
 */
export function isCartIntent(message) {
  return /\b(?:carrinho|vou levar|pode adicionar|adicione|add to cart|i(?:'ll| will) take it)\b/i.test(
    message,
  );
}

/** Recognize a cover request without granting the model general web access.
 * @example isCoverIntent("busca imagens do livro na internet")
 */
export function isCoverIntent(message) {
  return (
    /\b(?:capa|capas|imagem|imagens|cover|covers|image|images)\b/i.test(
      message,
    ) &&
    /\b(?:livro|t[ií]tulo|produto|book|title|product|esse|este|this|dele)\b/i.test(
      message,
    )
  );
}

/** Recognize price or competitor comparison requests for an honest local answer.
 * @example isPriceIntent("qual o valor nos concorrentes?")
 */
export function isPriceIntent(message) {
  return /\b(?:pre[cç]o|pre[cç]os|valor|valores|custa|custam|concorrentes?|price|prices|cost|competitors?)\b/i.test(
    message,
  );
}

/** Recognize stock questions without treating missing quantity as zero.
 * @example isQuantityIntent("quantos exemplares há em estoque?")
 */
export function isQuantityIntent(message) {
  return /\b(?:quantidade|quantos|estoque|disponibilidade|units?|quantity|stock|availability)\b/i.test(
    message,
  );
}

async function findCartSelection(
  message,
  history,
  actor,
  repository,
  sessionContext,
) {
  if (sessionContext.selectedProduct) {
    const verified = await repository.searchProducts(
      actor.tenantId,
      sessionContext.selectedProduct.title,
    );
    const selected = verified.find(
      (item) => item.id === sessionContext.selectedProduct.id,
    );
    if (selected) return selected;
  }
  const candidates = [message, ...history.map((turn) => turn.user).reverse()];
  for (const text of candidates.slice(0, 5)) {
    if (text.length < 4 || text.length > 100) continue;
    const products = await repository.searchProducts(actor.tenantId, text);
    const folded = foldCatalogText(text);
    const selected = products.find((item) =>
      folded.includes(foldCatalogText(item.title)),
    );
    if (selected) return selected;
  }
  return null;
}

/** Build only the minimum context allowed to cross the model boundary.
 * @example modelInput("livro", policy)
 * @param {string} message @param {ReturnType<typeof createStorePolicy>} policy @param {object[]} [results]
 */
export function modelInput(
  message,
  policy,
  results = [],
  history = [],
  sessionContext = createSessionContext(),
) {
  return {
    message: redactForModel(message),
    history: history.slice(-4).map(({ user, assistant }) => ({
      user: redactForModel(String(user).slice(0, 500)),
      assistant: redactForModel(String(assistant).slice(0, 500)),
    })),
    locale: policy.locale,
    currency: policy.currency,
    policyVersion: policy.version,
    promptVersion: MAIA_PROMPT_VERSION,
    assistantProfileRevision: policy.assistantProfileRevision,
    allowedTools: policy.tools,
    toolResults: results,
    conversationContext: publicSessionContext(sessionContext),
    instruction: buildMaiaInstruction(policy),
  };
}

/** Report stable failure metadata without provider payload or credentials.
 * @example classifyModelFailure(new Error("HTTP 503"))
 * @param {unknown} error
 */
export function classifyModelFailure(error) {
  const status = String(error?.message || "").match(/HTTP (\d{3})/)?.[1];
  if (status) return `http_${status}`;
  if (error?.name === "TimeoutError") return "timeout";
  return "invalid_or_unavailable_model";
}

/** Remove common contact details before a provider sees the request.
 * @example redactForModel("meu email é a@b.com")
 * @param {string} message
 */
export function redactForModel(message) {
  return message
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[email removido]")
    .replace(/\b\+?\d[\d\s().-]{8,}\d\b/g, "[telefone removido]");
}

/** Run vetted tools; no generic network, SQL or arbitrary function dispatch exists here.
 * @example await executeCalls([{name:"catalog.search",arguments:{query:"livro"}}], input, policy, trace)
 * @param {object[]} calls @param {object} input @param {ReturnType<typeof createStorePolicy>} policy @param {object} trace
 */
export async function executeCalls(calls, input, policy, trace) {
  const { actor, repository, clock } = input;
  if (!Array.isArray(calls) || calls.length > MAIA_POLICY.maxToolCalls) {
    trace.denied.push("tool_budget");
    return [];
  }
  const results = [];
  for (const call of calls) {
    trace.requested.push(call?.name || "invalid");
    const result = await executeTool(call, actor, repository, policy);
    if (!result) {
      trace.denied.push(call?.name || "invalid");
      await repository.recordAudit(
        auditEvent(actor.tenantId, "tool_denied", clock),
      );
      continue;
    }
    trace.executed.push(call.name);
    results.push({ name: call.name, result });
  }
  return results;
}

/** Enforce object ownership at the final server operation.
 * @example executeTool({name:"order.read",arguments:{orderId:"o1"}}, actor, repository, policy)
 * @param {object} call @param {object} actor @param {object} repository @param {object} policy
 */
export async function executeTool(call, actor, repository, policy) {
  if (!call || !permitTool(policy, actor, call.name)) return null;
  if (call.name === "catalog.search") {
    const query = call.arguments?.query;
    if (
      typeof query !== "string" ||
      !query.trim() ||
      query.length > MAIA_POLICY.maxSearchCharacters
    )
      return null;
    return repository.searchProducts(actor.tenantId, query.trim());
  }
  if (call.name === "order.read") {
    const orderId = call.arguments?.orderId;
    const buyerId = actor.kind === "buyer" ? actor.id : call.arguments?.buyerId;
    if (
      typeof orderId !== "string" ||
      !orderId ||
      orderId.length > 80 ||
      typeof buyerId !== "string" ||
      !buyerId ||
      buyerId.length > 80
    )
      return null;
    return (
      (await repository.findOrder(actor.tenantId, buyerId, orderId)) || {
        found: false,
      }
    );
  }
  return null;
}

/** Form an audit event with no customer text.
 * @example auditEvent("store-a", "tool_denied", ()=>new Date())
 * @param {string} tenantId @param {string} event @param {()=>Date} clock
 */
export function auditEvent(tenantId, event, clock) {
  return { tenantId, event, at: clock().toISOString() };
}

/** Mark the single response delivered by this runner.
 * @example finish(trace, "Olá")
 * @param {object} trace @param {string} reply
 */
export function finish(trace, reply) {
  trace.reply = reply;
  return trace;
}
