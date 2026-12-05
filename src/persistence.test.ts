import { test } from "node:test";
import assert from "node:assert/strict";
import { SQLiteSearchStore } from "./persistence.js";

test("stores search history per user and rejects cross-user updates", () => {
  const store = new SQLiteSearchStore(":memory:");
  try {
    const request = {
      model: "Gazelle" as const,
      size: "EU 42",
      country: "Netherlands",
      shops: [],
      shipsToCountry: true,
    };
    store.create("alice", {
      id: "one",
      createdAt: "2026-01-01T00:00:00Z",
      status: "running",
      request,
      result: null,
    });
    assert.equal(store.list("bob").length, 0);
    assert.throws(() => store.finish("bob", "one", "failed", null));
    store.finish("alice", "one", "failed", null);
    assert.equal(store.list("alice")[0].status, "failed");
    assert.deepEqual(store.list("alice")[0].request, request);
  } finally {
    store.close();
  }
});
