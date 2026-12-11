import dotenv from "dotenv";
import {
  parseChatOptions,
  startTerminalChat,
} from "../infra/maia/terminal-chat.js";

dotenv.config({ path: ".env.development", quiet: true });

try {
  await startTerminalChat(parseChatOptions(process.argv.slice(2)));
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
