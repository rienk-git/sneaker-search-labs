# Development log

## Architecture discussion

Documented the initial local application design, security boundaries and a proposed implementation outline. Search tooling, response contract and other implementation details remain open. No specialist agents were used. Checks: documentation review and Git whitespace check. Active elapsed time: unknown.

## Search proof of concept

Built a TypeScript CLI using the official OpenAI SDK, hosted web search and structured output, with local validation and source links. A live Gazelle EU 42 search for the Netherlands returned HTTP 429; no offers or price-quality evidence could be assessed. No specialist agents were used. Active elapsed time: unknown.

## Live search retry

With API credits available, ran one Gazelle and one Superstar search for EU 41 1/3 in the Netherlands. Both returned structured results and one web-search call each. Neither confirmed availability in the requested size. The Gazelle result linked a category page rather than an individual product; the Superstar results included category links filtered to another size and duplicate links with differing prices. These are candidate results, not verified offers, and show that the response schema alone does not ensure product, price or size accuracy. Input/output token counts were 8,780/187 and 8,778/628 respectively; actual billed cost was not inspected. A separate attempt to open the Gazelle listing with a web tool failed, so its price was not independently verified. No specialist agents were used. Active elapsed time: unknown.

## Search coverage and size evidence

Added agent-reported shop coverage metadata, shipping fields and instructions to inspect size evidence and direct purchase links. A live Superstar EU 41 1/3 search reported three shops and four available offers, but all provided URLs pointed to one aggregator; the claimed shop checks, size availability and shipping were not independently verified. One candidate was under €80, but the prototype does not yet enforce a price threshold. The run used one search call and 8,916 input / 635 output tokens; actual cost was not inspected. TypeScript check and offline tests passed. No specialist agents were used. Active elapsed time: unknown.

## Low-reasoning model comparison

Changed the proof-of-concept default to gpt-5.4-mini with low reasoning and exposed web action types separately from the count of search actions. One live Superstar EU 41 1/3 search in the Netherlands returned three Zalando product links, all priced above €80, and claimed the size was available and standard delivery free. Those claims were not independently verified; a separate web-tool attempt to open one page failed. The agent reported three shops; that count is not independently verified. The response recorded two searches, three open-page actions and two find-in-page actions, with 34,297 input tokens and 2,315 output tokens (including 1,568 reasoning tokens). Actual cost was not inspected. TypeScript check and offline tests passed. No specialist agents were used. Active elapsed time: unknown.

## Broader retailer search

Refined the prompt to seek several independent retailers, distinguish comparison listings from retailer visits and require explicit size-in-stock evidence. Responses now expose web action details, including queries and page URLs. One live Superstar EU 41 1/3 run returned candidate offers from adidas (€84) and Foot Locker (€55), both with unconfirmed size. The tool trace recorded four search actions, opening adidas and Foot Locker pages, and a find-in-page action. The agent reported four shops checked, but the trace did not record opening pages for all four; the count remains an unverified claim. The run used 33,501 input and 1,621 output tokens, including 1,117 reasoning tokens. Actual charges and offer claims were not independently verified. TypeScript check, offline tests and Git whitespace check passed. No specialist agents were used. Active elapsed time: unknown.

## User-selected shops and shipping preference

Added repeatable shop inputs and an optional destination-shipping preference to the CLI search request, plus explicit shipping eligibility in the result. Documented corresponding future dashboard controls. The agent may still return unconfirmed shipping, and suggested shops do not guarantee coverage. TypeScript check, offline tests and Git whitespace check passed; no new live search was run. No specialist agents were used. Active elapsed time: unknown.

## Local search backend

Implemented a loopback-only TypeScript backend with a fixed local identity, a narrow SQLite search-history facade, and POST-response SSE events for observed start, completion and failure. Searches continue on client disconnect; process restarts can leave running records and recovery is not implemented. The dashboard and real authentication remain future work. TypeScript check passed. Five offline tests passed outside the sandbox, including SQLite ownership and an HTTP/SSE flow with a mocked search; the sandbox blocked the loopback test. No live OpenAI search or specialist agent was used. Active elapsed time: unknown.

## Fastify migration

Migrated the local backend to Fastify and its official SSE plugin. Fastify parses JSON bodies; tests cover UTF-8 characters split between chunks, failures, foreign origins, and completion after client disconnect. A first integration run exposed plugin initialization order; after correction, all eight offline tests passed. TypeScript and formatting checks passed. No live OpenAI search or specialist agent was used. Active elapsed time: unknown.

## Persistence review fixes

Made terminal status updates conditional on a search still being running, so an uncertain completion write cannot be overwritten by a failure update. An SSE failure now tells the client to check history before retrying. Persisted running records not active in this process are reported as unknown without modifying the stored record. Added tests for both cases; all ten offline tests and TypeScript checking passed. No specialist agents were used. Active elapsed time: unknown.

## React dashboard

Added a local React/Vite dashboard for search criteria, user-supplied shops, shipping preference, SSE lifecycle, offer evidence and saved search history. SSE parsing uses a library and handles split events and interrupted streams. The dashboard distinguishes unverified agent claims from established facts. TypeScript, build and twelve offline tests passed; the Vite proxy reached a local backend using a temporary database. No live paid search or browser rendering test was run. No specialist agents were used. Active elapsed time: unknown.

## Live search progress

Switched the OpenAI request to streaming structured responses, forwarding observed web activity and optional model-generated reasoning summaries to the dashboard. Final results are still validated before persistence. Thirteen offline tests passed, including mocked provider events, SSE forwarding and split client messages; TypeScript and build checks passed. A live paid API check was not run because approval was rejected. No specialist agents were used. Active elapsed time: unknown.

## Dashboard visual direction and search activity

Restyled the local dashboard with a high-contrast streetwear-inspired visual direction. Search activity now shows the latest update, a compact reasoning preview, a disclosure for earlier activity and a reduced-motion-aware waiting animation. TypeScript, frontend build and all thirteen offline tests passed. Browser rendering and a live paid search were not tested. No specialist agents were used. Active elapsed time: unknown.

## Experimental history layout

Moved recent searches beneath the search form into an independently scrollable list. Selecting a history entry opens its results in a panel that swipes in from the left and scrolls into view when off-screen; reduced-motion preferences disable the animation and smooth scrolling. History selection is disabled while a search is running to avoid mixing progress and selected results. The existing API returns at most 100 records; this is a scrollable list, not paginated infinite loading. TypeScript, formatting and frontend build checks passed; browser rendering was not tested. No specialist agents were used. Active elapsed time: unknown.

## GitHub Actions

Added a CI workflow for dependency installation, formatting, TypeScript checking, offline tests and the frontend build on pushes and pull requests. GitHub-hosted execution remains unverified until the workflow is pushed. No specialist agents were used. Active elapsed time: unknown.

## Showcase documentation and reflection

Recorded the current scope, observations from the search experiments, limitations and open questions in the showcase reflection. The owner reported that the dashboard works and GitHub Actions passes; no independent GitHub run or fresh live search was inspected during this documentation step. No specialist agents were used. Active elapsed time: unknown.

## Reflection focus

Reframed the showcase reflection around human direction, AI recommendations and the distinction between configured specialists and agents actually used. Recorded the owner’s preference to treat sneaker-search tuning and token use as secondary to learning about multi-agent development. No specialist agents were used. Active elapsed time: unknown.

## Proposed milestone workflow

Added the retrospective conclusion and a proposed milestone-based division of labour, including a bounded QA and security review as a possible first experiment. No specialist agents were used. Active elapsed time: unknown.

## Milestone review rules

Added a planned independent QA, architecture and security review milestone and made specialist expectations explicit for implementation milestones, with a default of one review pass and focused follow-up only when justified. No specialist agents were used in this documentation change. Active elapsed time: unknown.

## Independent specialist review milestone

Used separate QA, architecture and security review agents for bounded read-only reviews of the existing app. QA identified stale selected history and missing check-history guidance on a dropped stream; security identified Vite database exposure and a retailer-label/link mismatch; architecture identified provider coupling in the stored result type. The orchestrator fixed the QA issues and Vite exposure, added destination-host transparency and tests, and recorded the architecture trade-off for owner review. Security performed focused follow-ups after the material fix. All 22 offline tests passed, including synthetic Vite file-access and proxy tests; TypeScript, formatting and frontend build checks passed. See [the review report](reviews/2026-12-06-independent-review.md) for evidence and limitations. No live paid search or browser rendering test was run. Active elapsed time and token cost: unknown.

## Dashboard module proxy fix

Fixed the Vite API proxy matching `/api.ts` after the dashboard root moved. The proxy now targets API routes without intercepting the frontend module. Added a regression to the Vite/backend integration test; all 22 offline tests and TypeScript checking passed. No live paid search was run. No specialist agents were used. Active elapsed time: unknown.

## Practical progress and search history

Changed search feedback to show observed operational steps; subsequently added an optional local thinking stream, enabled by default. Added per-search and clear-all deletion with active-search protection. An implementation specialist and an independent QA specialist reviewed the history change. The offline suite passed 40 tests, including deletion and active-search cases; TypeScript and dashboard build checks passed. Browser interaction was not independently tested. Active elapsed time: unknown.

## Local model experiment

Added a local Ollama-backed single-page analysis path, with a dashboard provider switch and optional streamed model thinking. The owner confirmed the local model works. A Foot Locker experiment reached a retailer page after same-host redirects, but a category page was interpreted as an individual offer and its shipping evidence did not support the result. Adidas returned HTTP 403 for robots.txt; no conclusion was drawn about its cause. These observations do not establish reliable price, size or shipping extraction. Added a planned product-page crawling milestone to investigate source access, discovery and evidence quality. Architecture, security and QA specialists contributed bounded reviews during the experiment. No paid search was run as part of this documentation step. Active elapsed time: unknown.
