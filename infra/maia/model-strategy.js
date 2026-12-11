import { GeminiMaiaModel } from "./gemini-model.js";
import { OpenAiMaiaModel } from "./openai-model.js";

/** @typedef {import('./model-proposal.js').MaiaProposal} MaiaProposal */
/** @typedef {{name:string,generate:(context:object)=>Promise<MaiaProposal>}} MaiaModelStrategy */

/** Build ordered strategies from tenant configuration; provider credentials stay server-side.
 * @example createModelStrategies([{provider:"gemini",modelId:"gemini-3.8-flash"}], {credentials:{gemini:"key"},fetchRequest:fetch})
 * @param {{provider:string,modelId:string}[]} configuration
 * @param {{credentials:{gemini?:string,openai?:string},fetchRequest:typeof fetch}} dependencies
 * @returns {MaiaModelStrategy[]}
 */
export function createModelStrategies(configuration, dependencies) {
  if (
    !Array.isArray(configuration) ||
    configuration.length < 1 ||
    configuration.length > 2
  )
    throw new Error(
      `Invalid model strategy count ${configuration?.length}; expected one or two strategies.`,
    );
  return configuration.map((entry, index) => {
    if (
      !entry ||
      typeof entry.provider !== "string" ||
      typeof entry.modelId !== "string"
    )
      throw new Error(
        `Invalid model strategy ${JSON.stringify(entry)}; expected provider and modelId strings.`,
      );
    const name = `${index === 0 ? "primary" : "fallback"}:${entry.provider}:${entry.modelId}`;
    const options = {
      name,
      modelId: entry.modelId,
      fetchRequest: dependencies.fetchRequest,
    };
    if (entry.provider === "gemini")
      return new GeminiMaiaModel({
        ...options,
        apiKey: dependencies.credentials.gemini,
      });
    if (entry.provider === "openai")
      return new OpenAiMaiaModel({
        ...options,
        apiKey: dependencies.credentials.openai,
      });
    throw new Error(
      `Invalid model provider ${entry.provider}; expected gemini or openai.`,
    );
  });
}
