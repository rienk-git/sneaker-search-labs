# Sneaker Search Labs

An exploratory local showcase for an AI-assisted dashboard that finds Adidas Superstar and Gazelle sale offers by shoe size. The initial design uses React and TypeScript, a local TypeScript backend, SSE for progress, and SQLite for search history.

Project conventions are in [AGENTS.md](AGENTS.md); the specialist setup is described in [docs/agent-workflow.md](docs/agent-workflow.md). See the [roadmap](docs/roadmap.md) and [development log](docs/development-log.md) for current status.

See the [architecture](docs/architecture.md), [security](docs/security.md), [showcase reflection](docs/showcase-reflection.md) and [decision records](docs/adr/README.md) for the design, observations and open decisions. A local React dashboard and CLI search proof of concept are available.

## Development tools

[mise](https://mise.jdx.dev/) manages the project Node.js version. Run `mise install` from the project directory, then use `mise exec -- node --version` (or activate mise in your shell) to use it.

## Search proof of concept

The first slice is a local CLI that uses the OpenAI Responses API and web search to find offers. It returns structured JSON with source links, uncertainty and token usage; it does not independently verify retailer prices or size availability. API calls and web search may incur charges.

1. Install Node 26.13.0 with `mise install` and activate mise in your shell, or prefix the commands with `mise exec --`.
2. Run `npm ci`, copy `.env.example` to `.env`, and set `OPENAI_API_KEY` in `.env`.
3. Run `npm run search -- Gazelle "EU 42" Netherlands` (or use `Superstar`). The default is `gpt-5.4-mini` with low reasoning effort. Set `OPENAI_MODEL` in `.env` to use another compatible model; the legacy GPT-4.1 models do not receive a reasoning setting.

Run `npm run check` for TypeScript checking and `npm test` for offline validation tests. The response includes token usage and the number of web-search calls; these are not a calculated bill. The list and count of shops checked are reported by the model, may be incomplete or incorrect, and do not prove that retailer sites were visited. Shipping costs and size availability remain source-dependent claims; confirm them before purchasing. The same search flow is also available through the local dashboard and backend.

To prioritize shops and look for delivery to the destination, repeat `--shop` and add `--ships-to-country`:

```bash
npm run search -- Superstar "EU 41 1/3" Netherlands --shop Zalando --shop adidas.nl --ships-to-country
```

Shops are suggestions to the agent, not a guarantee of coverage. The shipping preference asks it to search for shops that deliver to the specified country; offers with uncertain eligibility may still be returned with `shipping_availability: "unconfirmed"`.

## Local backend

The backend uses Fastify and its official SSE plugin. Run `npm start` to start it on `127.0.0.1:3000`. It stores search history in `sneaker-search.sqlite` by default; `PORT` and `SQLITE_PATH` can be set in `.env`. The server binds to loopback and uses a fixed development identity; it is not suitable for public or multi-user access.

New database files are created with owner-only permissions on POSIX systems; existing files retain their current permissions. For a custom database inside the repository, use the ignored `.local/` directory (create it first) or ensure the chosen path is ignored by Git. SQLite files must be outside `dashboard/` and `node_modules/`, which Vite is allowed to serve.

`POST /api/searches` accepts JSON containing `model`, `size`, `country`, optional `shops`, and optional `shipsToCountry`. It streams `started`, observed `progress`, then `completed` or `failed`, as server-sent events on the POST response. Progress reports observed search and processing activity. For local searches, model-generated thinking can optionally be streamed to the dashboard. The search continues if the client disconnects. `GET /api/searches` returns up to 100 recent searches for the local identity. These endpoints are intended for a same-origin dashboard; development tooling must proxy `/api` to the backend.

A search not active in this backend process is reported as `unknown` if its stored status is still `running` (for example after a restart). The database record is not changed automatically; check the history before retrying. Search failures return a generic error and may be retried by starting a new search. The backend forwards supported live web-search activity when available; the complete action list in the final result comes from the API response. Progress is transient and is not restored from history.

## Dashboard

With dependencies installed and `OPENAI_API_KEY` in `.env`, run `npm run app` to start the backend and dashboard together. Press Ctrl+C to stop both. Open `http://127.0.0.1:5173/`. The Vite development proxy expects the backend on port 3000; if you change `PORT`, also adjust the proxy target in `vite.config.ts`.

Choose a model, size and country; add optional shops and a shipping preference; then run a search. The dashboard streams backend lifecycle events and shows saved history. Individual records or all history can be deleted; active searches are kept. Search results and shop counts are agent-reported and may be incomplete or incorrect. A disconnected search may continue: refresh history before retrying. `npm run build` checks the production frontend build; this project currently documents the local development setup, not a hosted deployment.

GitHub Actions runs formatting, TypeScript checks, offline tests and the dashboard build on pushes and pull requests. The checks do not require an OpenAI API key or make live model requests. Keep the Node version in `.github/workflows/ci.yml` aligned with `mise.toml`.

## Experimental local model

To analyze a single supplied retailer product page without an OpenAI API call, install [Ollama](https://ollama.com/download), start its local server with `ollama serve`, and download a model with `ollama pull qwen3:1.7b`. Local mode is enabled and selected by default. Its thinking toggle is on by default and can be disabled for practical progress only; thinking can take longer. Start the backend and dashboard, then paste a product URL from `www.adidas.nl`, `www.footlocker.nl`, `www.wehkamp.nl`, `www.zalando.nl`, or `bellerose.com`. `LOCAL_LLM_MODEL` can select another installed model. An OpenAI key is not required when local mode is enabled. If a key is also configured, use the header switch to choose OpenAI; those searches can incur charges. Set `LOCAL_LLM_ENABLED=false` in `.env` to disable local mode on the server.

This is page analysis, not web search: it does not discover shops or offers. It respects the retailer's robots rules and does not bypass blocking; a page can therefore be inaccessible or lack readable price and stock information. Small models can misinterpret or invent details, so verify all results at the retailer. Inference uses local computing resources, and speed depends on the machine. Only the product page text is sent to Ollama on localhost; the experiment does not send it to OpenAI.

If Ollama was installed with mise without activating it globally, start it with `mise exec ollama@0.40.21 -- ollama serve`. Ollama runs separately from `npm run app`. If Ollama becomes unresponsive, restart the backend and Ollama; an interrupted search may appear as `unknown` in history. Live retailer access and extraction quality depend on the page and model.

The owner has confirmed that local Ollama analysis works in the dashboard. One observed Foot Locker result treated a category page as a product and returned unsupported shipping claims. Treat these results as experimental; product discovery and broader evaluation are planned in the [roadmap](docs/roadmap.md).
