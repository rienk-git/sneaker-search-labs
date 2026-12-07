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
import { validateProductUrl } from "./retailer-page.js";

const input = z
  .object({
    model: z.enum(["Superstar", "Gazelle"]),
    size: z.string().trim().min(1).max(40),
    country: z.string().trim().min(1).max(100),
    shops: z.array(z.string().trim().min(1).max(200)).max(30).default([]),
    shipsToCountry: z.boolean().default(false),
    provider: z.enum(["local", "openai"]).optional(),
    productUrl: z.string().trim().min(1).max(2048).optional(),
    thinking: z.boolean().optional(),
  })
  .strict();
const userId = "local-development-user";
type Search = (
  request: SearchRequest,
  onProgress: ProgressCallback,
) => Promise<SearchResult>;

export function createApp(
  store: SearchStore,
  search: Search,
  features = { localLlmEnabled: false, openaiEnabled: true },
) {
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
    app.get("/api/features", async () => features);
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
    app.delete("/api/searches", async (_req, reply) => {
      try {
        return {
          deleted: store.removeAll(userId, [...activeSearches]),
          active: activeSearches.size,
        };
      } catch {
        console.error("Unable to clear search history");
        return reply
          .code(500)
          .send({ error: "Unable to clear searches. Please retry." });
      }
    });
    app.delete<{ Params: { id: string } }>(
      "/api/searches/:id",
      async (req, reply) => {
        if (activeSearches.has(req.params.id))
          return reply
            .code(409)
            .send({ error: "Cannot remove an active search." });
        try {
          if (!store.remove(userId, req.params.id))
            return reply.code(404).send({ error: "Search not found." });
          return reply.code(204).send();
        } catch {
          console.error("Unable to remove search");
          return reply
            .code(500)
            .send({ error: "Unable to remove search. Please retry." });
        }
      },
    );
    app.post("/api/searches", { sse: "manual" }, async (req, reply) => {
      if (
        !/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] ?? "")
      )
        return reply.code(415).send({ error: "Expected application/json" });
      const parsed = input.safeParse(req.body);
      if (!parsed.success)
        return reply.code(400).send({ error: "Invalid search request" });
      const criteria = parsed.data;
      if (criteria.provider === "local") {
        if (!features.localLlmEnabled || !criteria.productUrl)
          return reply.code(400).send({
            error: "Local search is unavailable or missing a product URL",
          });
        try {
          const url = validateProductUrl(criteria.productUrl);
          url.search = "";
          url.hash = "";
          criteria.productUrl = url.href;
        } catch {
          return reply.code(400).send({ error: "Invalid product URL" });
        }
      } else {
        if (!features.openaiEnabled || criteria.productUrl)
          return reply.code(400).send({
            error: "OpenAI search is unavailable or request is invalid",
          });
      }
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
