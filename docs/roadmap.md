# Roadmap

The following is an initial implementation outline based on the architecture discussion. Scope and sequencing can be refined before implementation.

1. **Validate the search approach (initial proof of concept completed).** Choose and test the agent and web-search tooling against representative sneaker searches, including evidence, size availability, limitations and cost. Define the structured response contract.
2. **Build the local search flow (initial backend implemented).** Add a TypeScript backend, a fixed local development identity, SQLite behind a narrow persistence facade, and SSE for observable search progress. Handle errors and uncertain results clearly.
3. **Build the dashboard (initial local implementation).** Add the React and TypeScript interface for selecting search criteria, following progress, inspecting source-backed offers and reviewing saved searches.
4. **Review the showcase (reflection recorded).** The owner reports the dashboard and GitHub Actions work. See the [showcase reflection](showcase-reflection.md) for observations, verification limits and open questions; systematic retailer-level evaluation remains open.

5. **Independent specialist reviews (performed; awaiting owner review).** Have separate QA, architecture and security specialists review the existing local application with bounded, read-only assignments. QA reviews behavior, tests and regressions; architecture reviews boundaries, dependencies and unnecessary complexity; security reviews local access, secrets and untrusted data. Each reports concrete findings with evidence, checks actually run and known limitations; the orchestrator compares them with already documented issues and records the outcome. Integrate fixes that are in scope, run relevant checks and request focused follow-up only if a substantive unresolved issue or material change warrants it. Present remaining findings and trade-offs for owner review. No live paid searches or additional feature work are required for this milestone. See the [review report](reviews/2026-12-06-independent-review.md) for findings, fixes and remaining decisions.

Real OIDC login, provider integrations, scheduling, notifications and multi-user hosting are potential future work, not commitments for the initial local showcase.
