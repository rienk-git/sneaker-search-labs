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

`POST /api/searches` accepts JSON containing `model`, `size`, `country`, optional `shops`, and optional `shipsToCountry`. It streams `started`, observed `progress`, then `completed` or `failed`, as server-sent events on the POST response. Progress can include web-search activity and model-generated reasoning summaries when provided by the API. The search continues if the client disconnects. `GET /api/searches` returns up to 100 recent searches for the local identity. These endpoints are intended for a same-origin dashboard; development tooling must proxy `/api` to the backend.

A search not active in this backend process is reported as `unknown` if its stored status is still `running` (for example after a restart). The database record is not changed automatically; check the history before retrying. Search failures return a generic error and may be retried by starting a new search. The backend forwards supported live web-search events and reasoning-summary text when available; the complete action list in the final result comes from the API response. Progress is transient and is not restored from history.

## Dashboard

With dependencies installed and `OPENAI_API_KEY` in `.env`, start the backend with `npm start` in one terminal and the dashboard with `npm run dev` in another. Open `http://127.0.0.1:5173/`. The Vite development proxy expects the backend on port 3000; if you change `PORT`, also adjust the proxy target in `vite.config.ts`.

Choose a model, size and country; add optional shops and a shipping preference; then run a search. The dashboard streams backend lifecycle events and shows saved history. Search results and shop counts are agent-reported and may be incomplete or incorrect. A disconnected search may continue: refresh history before retrying. `npm run build` checks the production frontend build; this project currently documents the local development setup, not a hosted deployment.

GitHub Actions runs formatting, TypeScript checks, offline tests and the dashboard build on pushes and pull requests. The checks do not require an OpenAI API key or make live model requests. Keep the Node version in `.github/workflows/ci.yml` aligned with `mise.toml`.
