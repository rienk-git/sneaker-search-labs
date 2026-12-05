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

test("new database files are private to the local user", async () => {
  const { mkdtemp, stat, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const root = await mkdtemp(join(tmpdir(), "sneaker-db-test-"));
  const path = join(root, "history.sqlite");
  const store = new SQLiteSearchStore(path);
  try {
    assert.equal((await stat(path)).mode & 0o077, 0);
  } finally {
    store.close();
    await rm(root, { recursive: true, force: true });
  }
});
