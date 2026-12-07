# Independent specialist reviews — 6 December 2026

## Scope and method

Three separately assigned agents followed the QA, architecture and security role instructions and reviewed the existing local application. Their assignments were read-only and bounded; no live paid search was run. The orchestrator compared their reports with known limitations, implemented focused fixes and ran the checks below. The agents shared the repository and may have shared assumptions, so these reviews are not organizationally independent and do not establish that the application is free of defects.

## Findings and outcomes

### Security: development server could expose the SQLite file

The security reviewer found that Vite's original project-root serving configuration allowed the default SQLite history file to be requested, and its default local-origin CORS policy could allow another localhost web application to read it. The original observation used Vite's configuration APIs and did not read the user's database contents. The reviewer also identified that custom paths and Vite's public directory needed consideration.

**Outcome:** Vite now serves a dedicated dashboard root, restricts filesystem access, disables the unused public directory and cross-origin access, and denies SQLite paths and common sidecars. The backend rejects database paths inside Vite-served directories. The existing default database stays in place. New database files are created with owner-only permissions on POSIX; existing files retain their current permissions. Regression tests use synthetic files to cover default and custom names, sidecars, a public-directory path and differing Vite/backend configuration, plus a working dashboard proxy. The security reviewer performed focused follow-ups on this material fix and found no remaining blocker within the stated local-only threat model; the final configuration check did not read real database contents.

**Remaining limitation:** an existing database's permissions are not changed automatically. Arbitrary custom database names inside the repository are not all ignored by Git; use the ignored `.local/` directory or add an explicit ignore rule. The fixed local identity is not authentication.

### QA: stale selected history

The QA reviewer found by code inspection that refreshing history replaced the list but not the separately stored selected object. A search could remain shown as running after refresh even if the list showed it completed. The reviewer did not reproduce this in a browser.

**Outcome:** the dashboard now stores the selected ID and derives the selected record from the current history, so a refresh updates the displayed record. Browser rendering and interaction were not independently tested during this milestone.

### QA: interrupted SSE stream lacked retry guidance

The QA reviewer reproduced a rejected stream read using a synthetic stream: the raw error could be displayed without advising the user to check history, even though a paid search may continue after disconnect.

**Outcome:** both connection failures and interrupted streams now tell the user to check history before retrying. Offline tests cover both cases.

### Architecture: result contract coupled to provider implementation

The architecture reviewer found that the persisted and API-facing result type is derived from the concrete OpenAI search function and includes provider-derived usage and web-action data. Stored JSON is read with type assertions rather than a versioned application-owned contract. The SQLite facade isolates the database implementation but not this result shape from provider changes.

**Outcome:** recorded for owner discussion rather than introducing a speculative abstraction or migration mechanism in this review milestone. If provider replacement or schema evolution becomes a concrete requirement, consider a small application-owned result DTO and an explicit compatibility strategy. The reviewer found no demonstrated critical architecture blocker for the current local scope.

### Transparency: retailer name versus link destination

The security reviewer noted a previously observed limitation: an agent-reported retailer label can accompany a comparison-site link. The dashboard now displays the actual product-link hostname alongside the link. This helps users see the destination; it does not authenticate the retailer or verify the offer.

Previously documented limits—100 recent history records, uncertain model claims, and `unknown` status after a restart—were not counted as new findings.

## Checks and boundaries

- QA ran five targeted offline test files and reproduced the interrupted-stream issue with synthetic input.
- Architecture ran TypeScript checking, formatting verification and Git whitespace checking; it did not test browser rendering or perform an in-depth security review.
- Security inspected Vite's configuration and file metadata without reading the real database or credentials; it did not run a dependency vulnerability audit or verify live offers.
- The orchestrator ran the full offline suite (22 tests passed), formatting and TypeScript checks, and the frontend build after the fixes. Local socket tests required running outside the sandbox.
- No live OpenAI search, browser rendering test, or paid API request was performed for this review. Actual elapsed active time and token cost were not measured.
