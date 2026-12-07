import { test } from "node:test";
import assert from "node:assert/strict";
import { clearSearches, deleteSearch, startSearch } from "../dashboard/api.js";

const criteria = {
  model: "Superstar" as const,
  size: "EU 41 1/3",
  country: "Netherlands",
  shops: [],
  shipsToCountry: true,
};

test("parses SSE events split across response chunks", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      new ReadableStream({
        start(controller) {
          const bytes = new TextEncoder().encode(
            'event: started\ndata: {"id":"one"}\n\nevent: progress\ndata: {"id":"one","kind":"activity","message":"Checking"}\n\nevent: completed\ndata: {"id":"one","result":{"offers":[]}}\n\n',
          );
          controller.enqueue(bytes.slice(0, 25));
          controller.enqueue(bytes.slice(25));
          controller.close();
        },
      }),
      { status: 200 },
    );
  try {
    const events: string[] = [];
    await startSearch(criteria, (event) => events.push(event.event));
    assert.deepEqual(events, ["started", "progress", "completed"]);
  } finally {
    globalThis.fetch = original;
  }
});

test("an incomplete stream tells the user to check history", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response('event: started\ndata: {"id":"one"}\n\n', { status: 200 });
  try {
    await assert.rejects(
      startSearch(criteria, () => {}),
      /Check history/,
    );
  } finally {
    globalThis.fetch = original;
  }
});

test("a dropped stream tells the user to check history before retrying", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(
            new TextEncoder().encode('event: started\ndata: {"id":"one"}\n\n'),
          );
        },
        pull(controller) {
          controller.error(new Error("terminated"));
        },
      }),
      { status: 200 },
    );
  try {
    await assert.rejects(
      startSearch(criteria, () => {}),
      /Check history before retrying/,
    );
  } finally {
    globalThis.fetch = original;
  }
});

test("a connection failure before headers advises checking history", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("network error");
  };
  try {
    await assert.rejects(
      startSearch(criteria, () => {}),
      /Check history before retrying/,
    );
  } finally {
    globalThis.fetch = original;
  }
});

test("history deletion sends the intended request and reports active conflicts", async () => {
  const original = globalThis.fetch;
  const calls: { url: string; method: string | undefined }[] = [];
  globalThis.fetch = async (input, init) => {
    calls.push({ url: String(input), method: init?.method });
    if (calls.length === 1) return new Response(null, { status: 204 });
    if (calls.length === 2) return new Response(null, { status: 409 });
    return Response.json({ deleted: 2, active: 1 });
  };
  try {
    await deleteSearch("record/one");
    await assert.rejects(deleteSearch("running"), /still running/);
    assert.deepEqual(await clearSearches(), { deleted: 2, active: 1 });
    assert.deepEqual(calls, [
      { url: "/api/searches/record%2Fone", method: "DELETE" },
      { url: "/api/searches/running", method: "DELETE" },
      { url: "/api/searches", method: "DELETE" },
    ]);
  } finally {
    globalThis.fetch = original;
  }
});
