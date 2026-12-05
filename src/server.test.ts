import { test } from "node:test";
import assert from "node:assert/strict";
import { request as httpRequest } from "node:http";
import { SQLiteSearchStore, type SearchResult } from "./persistence.js";
import { createApp } from "./server.js";

const result = {
  offers: [],
  limitations: ["No offers"],
  metadata: {},
  usage: null,
  web_actions: [],
  web_search_calls: 0,
} as unknown as SearchResult;
const payload = { model: "Gazelle", size: "EU 41⅓", country: "Netherlands" };

test("streams lifecycle, saves results and rejects a foreign origin", async () => {
  const store = new SQLiteSearchStore(":memory:");
  const app = createApp(store, async (_request, progress) => {
    await progress({ kind: "activity", message: "Searching the web…" });
    await progress({ kind: "reasoning", delta: "Checking sources" });
    return result;
  });
  try {
    const denied = await app.inject({
      method: "POST",
      url: "/api/searches",
      headers: {
        host: "localhost",
        origin: "https://example.com",
        "content-type": "application/json",
      },
      payload,
    });
    assert.equal(denied.statusCode, 403);
    const response = await app.inject({
      method: "POST",
      url: "/api/searches",
      headers: { host: "localhost" },
      payload,
    });
    assert.equal(response.statusCode, 200);
    assert.match(response.body, /event: started/);
    assert.match(response.body, /event: progress/);
    assert.match(response.body, /Checking sources/);
    assert.match(response.body, /event: completed/);
    assert.equal(store.list("local-development-user")[0].status, "completed");
  } finally {
    await app.close();
    store.close();
  }
});

test("reports a failed search and persists failure", async () => {
  const store = new SQLiteSearchStore(":memory:");
  const app = createApp(store, async () => {
    throw new Error("private provider detail");
  });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/searches",
      headers: { host: "localhost" },
      payload,
    });
    assert.match(response.body, /event: failed/);
    assert.doesNotMatch(response.body, /private provider detail/);
    assert.equal(store.list("local-development-user")[0].status, "failed");
  } finally {
    await app.close();
    store.close();
  }
});

test("correctly decodes UTF-8 characters split across request chunks", async () => {
  const store = new SQLiteSearchStore(":memory:");
  const app = createApp(store, async () => result);
  const url = await app.listen({ port: 0, host: "127.0.0.1" });
  try {
    const bytes = Buffer.from(JSON.stringify(payload));
    const split = bytes.indexOf(Buffer.from("⅓")) + 1;
    await new Promise<void>((resolve, reject) => {
      const req = httpRequest(
        `${url}/api/searches`,
        { method: "POST", headers: { "content-type": "application/json" } },
        (res) => {
          res.resume();
          res.on("end", resolve);
        },
      );
      req.on("error", reject);
      req.write(bytes.subarray(0, split));
      setImmediate(() => req.end(bytes.subarray(split)));
    });
    assert.equal(
      store.list("local-development-user")[0].request.size,
      "EU 41⅓",
    );
  } finally {
    await app.close();
    store.close();
  }
});

test("persists results after the client disconnects", async () => {
  const store = new SQLiteSearchStore(":memory:");
  let finish!: (value: SearchResult) => void;
  const pending = new Promise<SearchResult>((resolve) => {
    finish = resolve;
  });
  const app = createApp(store, async () => pending);
  const url = await app.listen({ port: 0, host: "127.0.0.1" });
  try {
    const response = await fetch(`${url}/api/searches`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const reader = response.body!.getReader();
    const first = await reader.read();
    assert.match(new TextDecoder().decode(first.value), /event: started/);
    await reader.cancel();
    finish(result);
    // Wait for the backend's own completion rather than assuming disconnect cancels it.
    for (
      let i = 0;
      i < 100 && store.list("local-development-user")[0].status === "running";
      i++
    )
      await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(store.list("local-development-user")[0].status, "completed");
  } finally {
    finish(result);
    await app.close();
    store.close();
  }
});

test("preserves a completed result if saving reports an uncertain failure", async () => {
  const store = new SQLiteSearchStore(":memory:");
  const facade = {
    create: store.create.bind(store),
    list: store.list.bind(store),
    finish: (...args: Parameters<typeof store.finish>) => {
      store.finish(...args);
      if (args[2] === "completed") throw new Error("ambiguous write outcome");
    },
  };
  const app = createApp(facade, async () => result);
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/searches",
      headers: { host: "localhost" },
      payload,
    });
    assert.match(response.body, /save status is uncertain/);
    const record = store.list("local-development-user")[0];
    assert.equal(record.status, "completed");
    assert.deepEqual(record.result, result);
  } finally {
    await app.close();
    store.close();
  }
});

test("reports searches not active in this process as unknown", async () => {
  const store = new SQLiteSearchStore(":memory:");
  store.create("local-development-user", {
    id: "old",
    createdAt: "2026-01-01T00:00:00Z",
    status: "running",
    request: {
      model: "Gazelle",
      size: "EU 42",
      country: "Netherlands",
      shops: [],
      shipsToCountry: false,
    },
    result: null,
  });
  const app = createApp(store, async () => result);
  try {
    const response = await app.inject({
      method: "GET",
      url: "/api/searches",
      headers: { host: "localhost" },
    });
    assert.equal(response.json().searches[0].status, "unknown");
    assert.equal(store.list("local-development-user")[0].status, "running");
  } finally {
    await app.close();
    store.close();
  }
});
