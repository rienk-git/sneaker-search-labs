import "dotenv/config";
import OpenAI from "openai";
import { Ollama } from "ollama";
import { SQLiteSearchStore } from "./persistence.js";
import { searchOffers, searchLocalOffers } from "./search.js";
import { createApp } from "./server.js";
import { validateDatabasePath } from "./database-path.js";

const localLlmEnabled = process.env.LOCAL_LLM_ENABLED !== "false";
const openaiEnabled = Boolean(process.env.OPENAI_API_KEY);
if (!openaiEnabled && !localLlmEnabled)
  throw new Error(
    "Set OPENAI_API_KEY or enable LOCAL_LLM_ENABLED in .env before starting the server",
  );
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Invalid PORT");
const store = new SQLiteSearchStore(
  validateDatabasePath(process.env.SQLITE_PATH ?? "sneaker-search.sqlite"),
);
const client = openaiEnabled ? new OpenAI({ maxRetries: 0 }) : null;
const localClient = localLlmEnabled
  ? new Ollama({ host: "http://127.0.0.1:11434" })
  : null;
const server = createApp(
  store,
  (request, onProgress) => {
    if (request.provider === "local") {
      if (!localClient) throw new Error("Local search is disabled");
      return searchLocalOffers(
        localClient,
        request,
        process.env.LOCAL_LLM_MODEL || "qwen3:1.7b",
        onProgress,
      );
    }
    if (!client) throw new Error("OpenAI search is disabled");
    return searchOffers(
      client,
      request,
      process.env.OPENAI_MODEL || "gpt-5.4-mini",
      onProgress,
    );
  },
  { localLlmEnabled, openaiEnabled },
);
await server.listen({ port, host: "127.0.0.1" });
console.log(`Local server listening on http://127.0.0.1:${port}`);
