import dotenv from "dotenv";
import {
  listGeminiGenerationModels,
  formatGeminiModel,
} from "../infra/maia/gemini-model-catalog.js";
import { TERMINAL_DEMO_FIXTURE } from "../infra/maia/terminal-demo.js";

dotenv.config({ path: ".env.development", quiet: true });

if (process.argv.includes("--help")) {
  process.stdout.write(
    "Uso: npm run maia:models\nLista modelos Gemini anunciados para generateContent. Configure GEMINI_API_KEY em .env.development.\n",
  );
} else {
  try {
    const selected =
      process.env.GEMINI_MODEL ||
      TERMINAL_DEMO_FIXTURE.stores[0].modelStrategies[0].modelId;
    const models = await listGeminiGenerationModels({
      apiKey: process.env.GEMINI_API_KEY,
      fetchRequest: fetch,
    });
    process.stdout.write(
      `Gemini: ${models.length} modelos anunciados para generateContent (* selecionado: ${selected})\n`,
    );
    for (const model of models)
      process.stdout.write(`${formatGeminiModel(model, selected)}\n`);
    process.stdout.write(
      "A lista inclui modelos especializados (imagem, voz etc.) e não confirma compatibilidade com o chat MAIA, quota, free tier ou sucesso de geração.\n",
    );
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
