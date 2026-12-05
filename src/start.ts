import "dotenv/config";
import OpenAI from "openai";
import { SQLiteSearchStore } from "./persistence.js";
import { searchOffers } from "./search.js";
import { createApp } from "./server.js";
import { validateDatabasePath } from "./database-path.js";

if (!process.env.OPENAI_API_KEY)
  throw new Error("Set OPENAI_API_KEY in .env before starting the server");
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Invalid PORT");
const store = new SQLiteSearchStore(
  validateDatabasePath(process.env.SQLITE_PATH ?? "sneaker-search.sqlite"),
);
const client = new OpenAI({ maxRetries: 0 });
const server = createApp(store, (request, onProgress) =>
  searchOffers(
    client,
    request,
    process.env.OPENAI_MODEL || "gpt-5.4-mini",
    onProgress,
  ),
);
await server.listen({ port, host: "127.0.0.1" });
console.log(`Local server listening on http://127.0.0.1:${port}`);
