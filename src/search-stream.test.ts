import { test } from "node:test";
import assert from "node:assert/strict";
import type OpenAI from "openai";
import { searchOffers, type SearchProgress } from "./search.js";

const request = {
  model: "Superstar" as const,
  size: "EU 41 1/3",
  country: "Netherlands",
  shops: [],
  shipsToCountry: true,
};
test("forwards observed activity and reasoning before validated final result", async () => {
  const events = [
    { type: "response.web_search_call.searching" },
    {
      type: "response.reasoning_summary_text.delta",
      delta: "Checking sources",
    },
    {
      type: "response.output_item.done",
      item: { type: "web_search_call", action: { type: "open_page" } },
    },
  ];
  const response = {
    status: "completed",
    output_parsed: { offers: [], limitations: [], shops_checked: [] },
    output: [],
    usage: null,
  };
  const stream = {
    async *[Symbol.asyncIterator]() {
      yield* events;
    },
    async finalResponse() {
      return response;
    },
  };
  const client = { responses: { stream: () => stream } } as unknown as OpenAI;
  const progress: SearchProgress[] = [];
  const result = await searchOffers(
    client,
    request,
    "gpt-5.4-mini",
    async (event) => {
      progress.push(event);
    },
  );
  assert.deepEqual(
    progress.map((event) => event.kind),
    ["activity", "reasoning", "activity"],
  );
  assert.deepEqual(result.offers, []);
});
