# Sneaker Search Labs

An exploratory local showcase for an AI-assisted dashboard that finds Adidas Superstar and Gazelle sale offers by shoe size. The initial design uses React and TypeScript, a local TypeScript backend, SSE for progress, and SQLite for search history.

Project conventions are in [AGENTS.md](AGENTS.md); the specialist setup is described in [docs/agent-workflow.md](docs/agent-workflow.md). See the [roadmap](docs/roadmap.md) and [development log](docs/development-log.md) for current status.

See the [architecture](docs/architecture.md), [security](docs/security.md) and [decision records](docs/adr/README.md) for the agreed direction and open decisions. A CLI search proof of concept is available; the dashboard is planned.

## Development tools

[mise](https://mise.jdx.dev/) manages the project Python version. Run `mise install` from the project directory, then use `mise exec -- python --version` (or activate mise in your shell) to use it. Python is available for tasks that need it; it does not prescribe the application's implementation language.

## Search proof of concept

The first slice is a local CLI that uses the OpenAI Responses API and web search to find offers. It returns structured JSON with source links, uncertainty and token usage; it does not independently verify retailer prices or size availability. API calls and web search may incur charges.

1. Install Node 26.13.0 with `mise install` and activate mise in your shell, or prefix the commands with `mise exec --`.
2. Run `npm ci`, copy `.env.example` to `.env`, and set `OPENAI_API_KEY` in `.env`.
3. Run `npm run search -- Gazelle "EU 42" Netherlands` (or use `Superstar`). The default is `gpt-5.4-mini` with low reasoning effort. Set `OPENAI_MODEL` in `.env` to use another compatible model; the legacy GPT-4.1 models do not receive a reasoning setting.

Run `npm run check` for TypeScript checking and `npm test` for offline validation tests. The response includes token usage and the number of web-search calls; these are not a calculated bill. The list and count of shops checked are reported by the model, may be incomplete or incorrect, and do not prove that retailer sites were visited. Shipping costs and size availability remain source-dependent claims; confirm them before purchasing. The React dashboard, SSE and persistence are planned separately.

To prioritize shops and look for delivery to the destination, repeat `--shop` and add `--ships-to-country`:

```bash
npm run search -- Superstar "EU 41 1/3" Netherlands --shop Zalando --shop adidas.nl --ships-to-country
```

Shops are suggestions to the agent, not a guarantee of coverage. The shipping preference asks it to search for shops that deliver to the specified country; offers with uncertain eligibility may still be returned with `shipping_availability: "unconfirmed"`.

## Local backend

The backend uses Fastify and its official SSE plugin. Run `npm start` to start it on `127.0.0.1:3000`. It stores search history in `sneaker-search.sqlite` by default; `PORT` and `SQLITE_PATH` can be set in `.env`. The server binds to loopback and uses a fixed development identity; it is not suitable for public or multi-user access.

`POST /api/searches` accepts JSON containing `model`, `size`, `country`, optional `shops`, and optional `shipsToCountry`. It streams `started`, then `completed` or `failed`, as server-sent events on the POST response. The search continues if the client disconnects. `GET /api/searches` returns up to 100 recent searches for the local identity. These endpoints are intended for a same-origin dashboard; development tooling must proxy `/api` to the backend.

A search not active in this backend process is reported as `unknown` if its stored status is still `running` (for example after a restart). The database record is not changed automatically; check the history before retrying. Search failures return a generic error and may be retried by starting a new search. The backend events describe its lifecycle, not individual model web actions; actions included in completed results come from the API response.
