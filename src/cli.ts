import "dotenv/config";
import OpenAI from "openai";
import { searchOffers } from "./search.js";
import { parseSearchArgs } from "./arguments.js";

try {
  const request = parseSearchArgs(process.argv.slice(2));
  if (!process.env.OPENAI_API_KEY)
    throw new Error("Set OPENAI_API_KEY in .env before running a search");
  const client = new OpenAI({ maxRetries: 0 });
  const result = await searchOffers(
    client,
    request,
    process.env.OPENAI_MODEL || "gpt-5.4-mini",
  );
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  if (error instanceof OpenAI.APIError) {
    console.error(
      `Search failed (API status ${error.status ?? "unknown"}). Check your API access and retry.`,
    );
  } else {
    console.error(
      error instanceof Error ? error.message : "Search failed. Please retry.",
    );
  }
  process.exitCode = 1;
}
