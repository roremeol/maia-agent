import { parseMaiaProposalText } from "./model-proposal.js";
import { maiaModelContract } from "./maia-locale.js";

/** Adapt Gemini's REST response to MAIA's provider-neutral model contract.
 * @example new GeminiMaiaModel({name:"primary",modelId:"gemini-3.8-flash",apiKey,fetchRequest:fetch})
 */
export class GeminiMaiaModel {
  /** @param {{name:string,modelId:string,apiKey:string,fetchRequest:typeof fetch,timeoutMs?:number}} options */
  constructor(options) {
    this.name = options.name;
    this.modelId = options.modelId;
    this.apiKey = options.apiKey;
    this.fetchRequest = options.fetchRequest;
    this.timeoutMs = options.timeoutMs ?? 15000;
    if (!/^[a-zA-Z0-9._-]+$/.test(this.modelId) || !this.apiKey)
      throw new Error(
        `Invalid Gemini model ${this.modelId}; expected model ID and server API key.`,
      );
  }

  /** Generate a structured proposal without granting the model direct tools.
   * @example await model.generate({message:"livro",allowedTools:["catalog.search"]})
   * @param {object} context
   */
  async generate(context) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${this.modelId}:generateContent`;
    const response = await this.fetchRequest(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": this.apiKey,
      },
      body: JSON.stringify(geminiRequest(context)),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok)
      throw new Error(
        `Gemini ${this.modelId} returned HTTP ${response.status}; expected 2xx.`,
      );
    return parseGeminiProposal(await response.json());
  }
}

/** Convert the stable internal contract to a JSON response request.
 * @example geminiRequest({message:"livro",instruction:"Ajude",allowedTools:[]})
 * @param {object} context
 */
export function geminiRequest(context) {
  return {
    systemInstruction: {
      parts: [
        {
          text: `${context.instruction} ${maiaModelContract(context.locale || "pt-BR", context.allowedTools || [])}`,
        },
      ],
    },
    contents: [
      ...(context.history || []).flatMap(({ user, assistant }) => [
        { role: "user", parts: [{ text: user }] },
        {
          role: "model",
          parts: [
            { text: JSON.stringify({ reply: assistant, toolCalls: [] }) },
          ],
        },
      ]),
      {
        role: "user",
        parts: [
          {
            text: JSON.stringify({
              message: context.message,
              locale: context.locale,
              currency: context.currency,
              conversationContext: context.conversationContext,
              toolResults: context.toolResults,
            }),
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      maxOutputTokens: 1024,
    },
  };
}

/** Reject malformed provider output instead of interpreting free text as commands.
 * @example parseGeminiProposal({candidates:[{content:{parts:[{text:'{"reply":"Oi","toolCalls":[]}' }]}}]})
 * @param {object} payload
 */
export function parseGeminiProposal(payload) {
  const raw = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof raw !== "string")
    throw new Error("Invalid Gemini proposal; expected candidate text.");
  return parseMaiaProposalText(raw);
}
