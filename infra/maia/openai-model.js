import { parseMaiaProposalText } from "./model-proposal.js";
import { maiaModelContract } from "./maia-locale.js";

/** Adapt the OpenAI Responses API to MAIA's strategy contract.
 * @example new OpenAiMaiaModel({name:"fallback",modelId:"gpt-4.1-mini",apiKey,fetchRequest:fetch})
 */
export class OpenAiMaiaModel {
  /** @param {{name:string,modelId:string,apiKey:string,fetchRequest:typeof fetch,timeoutMs?:number}} options */
  constructor(options) {
    this.name = options.name;
    this.modelId = options.modelId;
    this.apiKey = options.apiKey;
    this.fetchRequest = options.fetchRequest;
    this.timeoutMs = options.timeoutMs ?? 8000;
    if (!/^[a-zA-Z0-9._-]+$/.test(this.modelId) || !this.apiKey)
      throw new Error(
        `Invalid OpenAI model ${this.modelId}; expected model ID and server API key.`,
      );
  }

  /** Generate a proposal without giving the provider any executable tools.
   * @example await model.generate({message:"livro",allowedTools:["catalog.search"]})
   * @param {object} context
   */
  async generate(context) {
    const response = await this.fetchRequest(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(openAiRequest(this.modelId, context)),
        signal: AbortSignal.timeout(this.timeoutMs),
      },
    );
    if (!response.ok)
      throw new Error(
        `OpenAI ${this.modelId} returned HTTP ${response.status}; expected 2xx.`,
      );
    return parseOpenAiProposal(await response.json());
  }
}

/** Build a JSON-only request with no provider-hosted tools.
 * @example openAiRequest("gpt-4.1-mini", {message:"livro",allowedTools:[]})
 * @param {string} modelId @param {object} context
 */
export function openAiRequest(modelId, context) {
  return {
    model: modelId,
    instructions: `${context.instruction} ${maiaModelContract(context.locale || "pt-BR", context.allowedTools || [])}`,
    input: JSON.stringify({
      message: context.message,
      locale: context.locale,
      currency: context.currency,
      toolResults: context.toolResults,
      history: context.history,
      conversationContext: context.conversationContext,
    }),
    text: { format: { type: "json_object" } },
    max_output_tokens: 500,
    store: false,
  };
}

/** Read only completed text from a Responses API result.
 * @example parseOpenAiProposal({status:"completed",output:[{type:"message",content:[{type:"output_text",text:'{"reply":"Oi","toolCalls":[]}'}]}]})
 * @param {object} payload
 */
export function parseOpenAiProposal(payload) {
  const message = payload?.output?.find((item) => item.type === "message");
  const raw = message?.content?.find(
    (item) => item.type === "output_text",
  )?.text;
  if (payload?.status !== "completed" || typeof raw !== "string")
    throw new Error("Invalid OpenAI response; expected completed output text.");
  return parseMaiaProposalText(raw);
}
