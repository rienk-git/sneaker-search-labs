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
    remove: store.remove.bind(store),
    removeAll: store.removeAll.bind(store),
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

test("feature flags reject disabled providers before starting a search", async () => {
  const store = new SQLiteSearchStore(":memory:");
  let calls = 0;
  const app = createApp(
    store,
    async () => {
      calls++;
      return result;
    },
    {
      localLlmEnabled: false,
      openaiEnabled: true,
    },
  );
  try {
    const features = await app.inject({
      method: "GET",
      url: "/api/features",
      headers: { host: "localhost" },
    });
    assert.deepEqual(features.json(), {
      localLlmEnabled: false,
      openaiEnabled: true,
    });
    const response = await app.inject({
      method: "POST",
      url: "/api/searches",
      headers: { host: "localhost" },
      payload: {
        ...payload,
        provider: "local",
        productUrl: "https://www.adidas.nl/product.html",
      },
    });
    assert.equal(response.statusCode, 400);
    assert.equal(calls, 0);
    assert.deepEqual(store.list("local-development-user"), []);
  } finally {
    await app.close();
    store.close();
  }
});

test("local-only mode validates URLs and stores the same normalized URL passed to search", async () => {
  const store = new SQLiteSearchStore(":memory:");
  let received: string | undefined;
  const app = createApp(
    store,
    async (request) => {
      received = request.productUrl;
      return result;
    },
    {
      localLlmEnabled: true,
      openaiEnabled: false,
    },
  );
  const post = (body: object) =>
    app.inject({
      method: "POST",
      url: "/api/searches",
      headers: { host: "localhost" },
      payload: body,
    });
  try {
    const features = await app.inject({
      method: "GET",
      url: "/api/features",
      headers: { host: "localhost" },
    });
    assert.deepEqual(features.json(), {
      localLlmEnabled: true,
      openaiEnabled: false,
    });
    assert.equal((await post(payload)).statusCode, 400);
    for (const productUrl of [
      undefined,
      "http://www.adidas.nl/a.html",
      "https://attacker.example/a.html",
      "https://www.adidas.nl/",
    ]) {
      assert.equal(
        (await post({ ...payload, provider: "local", productUrl })).statusCode,
        400,
      );
    }
    assert.deepEqual(store.list("local-development-user"), []);
    const response = await post({
      ...payload,
      provider: "local",
      productUrl: "https://www.adidas.nl/product.html?tracking=secret#fragment",
    });
    assert.equal(response.statusCode, 200);
    assert.match(response.body, /event: completed/);
    assert.equal(received, "https://www.adidas.nl/product.html");
    assert.equal(
      store.list("local-development-user")[0].request.productUrl,
      received,
    );
  } finally {
    await app.close();
    store.close();
  }
});

test("deletes history while preserving active searches and other users", async () => {
  const store = new SQLiteSearchStore(":memory:");
  const request = {
    ...payload,
    model: "Gazelle" as const,
    shops: [],
    shipsToCountry: false,
  };
  for (const [user, id, status] of [
    ["local-development-user", "finished", "failed"],
    ["local-development-user", "stale", "running"],
    ["another-user", "other", "failed"],
  ] as const) {
    store.create(user, {
      id,
      createdAt: "2026-01-01T00:00:00Z",
      status: "running",
      request,
      result: null,
    });
    if (status === "failed") store.finish(user, id, "failed", null);
  }
  let finish!: (value: SearchResult) => void;
  let started!: () => void;
  const ready = new Promise<void>((resolve) => {
    started = resolve;
  });
  const pending = new Promise<SearchResult>((resolve) => {
    finish = resolve;
  });
  const app = createApp(store, async () => {
    started();
    return pending;
  });
  const inject = (method: "DELETE", url: string) =>
    app.inject({ method, url, headers: { host: "localhost" } });
  const search = app.inject({
    method: "POST",
    url: "/api/searches",
    headers: { host: "localhost" },
    payload,
  });
  try {
    await ready;
    const active = store
      .list("local-development-user")
      .find((record) => record.id !== "stale" && record.status === "running")!;
    assert.equal(
      (await inject("DELETE", `/api/searches/${active.id}`)).statusCode,
      409,
    );
    assert.equal(
      (await inject("DELETE", "/api/searches/other")).statusCode,
      404,
    );
    assert.equal(
      (await inject("DELETE", "/api/searches/finished")).statusCode,
      204,
    );
    assert.deepEqual((await inject("DELETE", "/api/searches")).json(), {
      deleted: 1,
      active: 1,
    });
    assert.equal(store.list("local-development-user")[0].id, active.id);
    assert.equal(store.list("another-user")[0].id, "other");
    finish(result);
    await search;
    assert.equal(store.list("local-development-user")[0].status, "completed");
    assert.deepEqual((await inject("DELETE", "/api/searches")).json(), {
      deleted: 1,
      active: 0,
    });
  } finally {
    finish(result);
    await app.close();
    store.close();
  }
});
