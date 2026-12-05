import Fastify, { type FastifyPluginAsync } from "fastify";
import { createRequire } from "node:module";
import "@fastify/sse";

const fastifySSE = createRequire(import.meta.url)(
  "@fastify/sse",
) as FastifyPluginAsync;
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { SearchStore, SearchResult } from "./persistence.js";
import type { SearchRequest, ProgressCallback } from "./search.js";

const input = z
  .object({
    model: z.enum(["Superstar", "Gazelle"]),
    size: z.string().trim().min(1).max(40),
    country: z.string().trim().min(1).max(100),
    shops: z.array(z.string().trim().min(1).max(200)).max(30).default([]),
    shipsToCountry: z.boolean().default(false),
  })
  .strict();
const userId = "local-development-user";
type Search = (
  request: SearchRequest,
  onProgress: ProgressCallback,
) => Promise<SearchResult>;

export function createApp(store: SearchStore, search: Search) {
  const app = Fastify({ bodyLimit: 16_384, logger: false });
  const activeSearches = new Set<string>();
  void app.register(fastifySSE);
  void app.register(async (app) => {
    app.addHook("onRequest", async (req, reply) => {
      reply.header("Cache-Control", "no-store");
      const host = req.headers.host ?? "";
      if (
        !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
        (req.headers.origin && req.headers.origin !== `http://${host}`)
      ) {
        return reply.code(403).send({ error: "Forbidden" });
      }
    });
    app.setErrorHandler((error, _req, reply) => {
      if (
        typeof error === "object" &&
        error !== null &&
        "statusCode" in error &&
        typeof error.statusCode === "number" &&
        error.statusCode >= 400 &&
        error.statusCode < 500
      ) {
        return reply
          .code(error.statusCode)
          .send({ error: "Invalid search request" });
      }
      console.error("Request failed");
      return reply.code(500).send({ error: "Request failed. Please retry." });
    });
    app.get("/api/searches", async (_req, reply) => {
      try {
        return {
          searches: store
            .list(userId)
            .map((record) =>
              record.status === "running" && !activeSearches.has(record.id)
                ? { ...record, status: "unknown" }
                : record,
            ),
        };
      } catch {
        console.error("Unable to read search history");
        return reply
          .code(500)
          .send({ error: "Unable to load searches. Please retry." });
      }
    });
    app.post("/api/searches", { sse: "manual" }, async (req, reply) => {
      if (
        !/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] ?? "")
      )
        return reply.code(415).send({ error: "Expected application/json" });
      const parsed = input.safeParse(req.body);
      if (!parsed.success)
        return reply.code(400).send({ error: "Invalid search request" });
      const criteria = parsed.data;
      const id = randomUUID();
      try {
        store.create(userId, {
          id,
          createdAt: new Date().toISOString(),
          status: "running",
          request: criteria,
          result: null,
        });
      } catch {
        console.error("Unable to save search");
        return reply
          .code(500)
          .send({ error: "Unable to start search. Please retry." });
      }
      activeSearches.add(id);
      reply.header("Cache-Control", "no-cache, no-store");
      reply.header("X-Content-Type-Options", "nosniff");
      // A disconnected client must not cancel the search or prevent persistence.
      const send = async (event: string, data: unknown) => {
        if (!reply.sse.isConnected) return;
        try {
          await reply.sse.send({ event, data });
        } catch {
          /* The client may have disconnected. */
        }
      };
      await send("started", { id });
      try {
        const result = await search(criteria, async (progress) =>
          send("progress", { id, ...progress }),
        );
        store.finish(userId, id, "completed", result);
        await send("completed", { id, result });
      } catch {
        console.error("Search failed or could not be saved");
        try {
          store.finish(userId, id, "failed", null);
        } catch {
          console.error("Unable to update search status");
        }
        await send("failed", {
          id,
          error:
            "Search failed or its save status is uncertain. Check history before retrying.",
        });
      } finally {
        activeSearches.delete(id);
      }
    });
  });
  return app;
}
