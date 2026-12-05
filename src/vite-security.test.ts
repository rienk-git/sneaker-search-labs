import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";
import { dashboardConfig } from "../vite.config.js";

test("Vite does not serve SQLite history, sidecars or env files", async () => {
  const root = await mkdtemp(join(tmpdir(), "sneaker-vite-test-"));
  const contents = "synthetic private data";
  const files = [
    "sneaker-search.sqlite",
    "sneaker-search.sqlite-wal",
    ".env",
    "history[1].data",
    "history[1].data-wal",
    "history[1].data-shm",
    "history[1].data-journal",
    "public/private.sqlite",
  ];
  await mkdir(join(root, "public"));
  const config = dashboardConfig(join(root, "history[1].data"));
  await Promise.all(files.map((name) => writeFile(join(root, name), contents)));
  await writeFile(join(root, "public-check.txt"), "public test file");
  const server = await createServer({
    ...config,
    configFile: false,
    root,
    server: {
      ...config.server,
      fs: { ...config.server?.fs, allow: [root] },
      port: 0,
      strictPort: false,
      hmr: false,
    },
  });
  try {
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === "string")
      throw new Error("No test server address");
    const publicResponse = await fetch(
      `http://127.0.0.1:${address.port}/public-check.txt`,
    );
    assert.equal(await publicResponse.text(), "public test file");
    for (const file of files) {
      for (const path of [`/${file}`, `/@fs/${join(root, file).slice(1)}`]) {
        const response: Response = await fetch(
          `http://127.0.0.1:${address.port}${path}`,
          { headers: { origin: "http://localhost:9876" } },
        );
        assert.notEqual(
          await response.text(),
          contents,
          `${path} must not expose contents`,
        );
        assert.equal(response.headers.get("access-control-allow-origin"), null);
      }
    }
  } finally {
    await server.close();
    await rm(root, { recursive: true, force: true });
  }
});

test("a configured database under public is not exposed as a public asset", async () => {
  const root = await mkdtemp(join(tmpdir(), "sneaker-vite-public-"));
  const publicDir = join(root, "public");
  await mkdir(publicDir);
  const database = join(publicDir, "private.data");
  await writeFile(database, "synthetic private data");
  const config = dashboardConfig(database);
  const server = await createServer({
    ...config,
    configFile: false,
    root,
    server: {
      ...config.server,
      fs: { ...config.server?.fs, allow: [root] },
      port: 0,
      strictPort: false,
      hmr: false,
    },
  });
  try {
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === "string")
      throw new Error("No test server address");
    for (const path of [
      "/private.data",
      "/public/private.data",
      `/@fs/${database.slice(1)}`,
    ]) {
      const response = await fetch(`http://127.0.0.1:${address.port}${path}`);
      assert.notEqual(await response.text(), "synthetic private data");
    }
  } finally {
    await server.close();
    await rm(root, { recursive: true, force: true });
  }
});

test("project-root data remains private when Vite and backend database settings differ", async () => {
  const root = await mkdtemp(join(process.cwd(), ".vite-private-test-"));
  const database = join(root, "history.data");
  await writeFile(database, "synthetic private data");
  const config = dashboardConfig("sneaker-search.sqlite");
  const server = await createServer({
    ...config,
    configFile: false,
    server: { ...config.server, port: 0, strictPort: false, hmr: false },
  });
  try {
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === "string")
      throw new Error("No test server address");
    const frontend = await fetch(`http://127.0.0.1:${address.port}/`);
    assert.match(await frontend.text(), /Sneaker Search Labs/);
    const response = await fetch(
      `http://127.0.0.1:${address.port}/@fs/${database.slice(1)}`,
    );
    assert.notEqual(await response.text(), "synthetic private data");
  } finally {
    await server.close();
    await rm(root, { recursive: true, force: true });
  }
});

test("restricted Vite serves the dashboard and proxies same-origin history", async () => {
  const { SQLiteSearchStore } = await import("./persistence.js");
  const { createApp } = await import("./server.js");
  const store = new SQLiteSearchStore(":memory:");
  const backend = createApp(store, async () => {
    throw new Error("Search is not used");
  });
  const target = await backend.listen({ host: "127.0.0.1", port: 0 });
  const config = dashboardConfig("sneaker-search.sqlite");
  const proxyPattern = Object.keys(config.server?.proxy ?? {})[0];
  assert.ok(proxyPattern);
  const server = await createServer({
    ...config,
    configFile: false,
    server: {
      ...config.server,
      port: 0,
      strictPort: false,
      hmr: false,
      proxy: { [proxyPattern]: { target, changeOrigin: false } },
    },
  });
  try {
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === "string")
      throw new Error("No test server address");
    const origin = `http://127.0.0.1:${address.port}`;
    assert.equal((await fetch(`${origin}/main.tsx`)).status, 200);
    const apiModule = await fetch(`${origin}/api.ts`);
    assert.equal(apiModule.status, 200);
    assert.match(await apiModule.text(), /startSearch/);
    const response = await fetch(`${origin}/api/searches`, {
      headers: { origin },
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { searches: [] });
  } finally {
    await server.close();
    await backend.close();
    store.close();
  }
});
