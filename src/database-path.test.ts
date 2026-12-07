import { test } from "node:test";
import assert from "node:assert/strict";
import { validateDatabasePath } from "./database-path.js";

test("database path stays outside Vite-served directories", () => {
  assert.equal(validateDatabasePath(":memory:"), ":memory:");
  assert.equal(
    validateDatabasePath("sneaker-search.sqlite"),
    "sneaker-search.sqlite",
  );
  assert.throws(
    () => validateDatabasePath("dashboard/private.data"),
    /outside directories/,
  );
  assert.throws(
    () => validateDatabasePath("node_modules/private.data"),
    /outside directories/,
  );
});

test("database path rejects a symlink into the dashboard", async () => {
  const { mkdtemp, symlink, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join, resolve } = await import("node:path");
  const root = await mkdtemp(join(tmpdir(), "sneaker-db-path-"));
  try {
    await symlink(resolve("dashboard"), join(root, "shortcut"), "dir");
    assert.throws(
      () => validateDatabasePath(join(root, "shortcut", "history.data")),
      /outside directories/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
