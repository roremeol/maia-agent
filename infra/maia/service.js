import { createModelStrategies } from "./model-strategy.js";
import { runMaia } from "./runtime.js";

/** Compose store-selected AI strategies with MAIA's provider-neutral runtime.
 * @example new MaiaService({repository,credentials:{gemini:key},fetchRequest:fetch,clock:()=>new Date()})
 */
export class MaiaService {
  /** @param {{repository:object,credentials:{gemini?:string,openai?:string},fetchRequest:typeof fetch,clock:()=>Date,additionalModels?:object[]}} dependencies */
  constructor(dependencies) {
    this.dependencies = dependencies;
  }

  /** Answer using the ordered strategies stored for the authenticated tenant.
   * @example await service.respond({actor:{tenantId:"store-a",id:"buyer-a"},message:"livro"})
   * @param {{actor:{tenantId:string,id:string},message:string,protectedValues?:string[]}} request
   */
  async respond(request) {
    const {
      repository,
      credentials,
      fetchRequest,
      clock,
      additionalModels = [],
    } = this.dependencies;
    const store = await repository.findStore(request.actor.tenantId);
    if (!store)
      throw new Error(
        `Unknown tenant ${request.actor.tenantId}; expected configured store.`,
      );
    const models = createModelStrategies(store.modelStrategies, {
      credentials,
      fetchRequest,
    });
    return runMaia({
      ...request,
      repository,
      models: [...models, ...additionalModels],
      clock,
    });
  }
}
