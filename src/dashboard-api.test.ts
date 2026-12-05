import { test } from "node:test";
import assert from "node:assert/strict";
import { startSearch } from "../dashboard/api.js";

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
            'event: started\ndata: {"id":"one"}\n\nevent: progress\ndata: {"id":"one","kind":"reasoning","delta":"Checking"}\n\nevent: completed\ndata: {"id":"one","result":{"offers":[]}}\n\n',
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
