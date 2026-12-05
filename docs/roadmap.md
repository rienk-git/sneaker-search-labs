# Roadmap

The following is an initial implementation outline based on the architecture discussion. Scope and sequencing can be refined before implementation.

1. **Validate the search approach (initial proof of concept completed).** Choose and test the agent and web-search tooling against representative sneaker searches, including evidence, size availability, limitations and cost. Define the structured response contract.
2. **Build the local search flow (initial backend implemented).** Add a TypeScript backend, a fixed local development identity, SQLite behind a narrow persistence facade, and SSE for observable search progress. Handle errors and uncertain results clearly.
3. **Build the dashboard (initial local implementation).** Add the React and TypeScript interface for selecting search criteria, following progress, inspecting source-backed offers and reviewing saved searches.
4. **Review the showcase.** Verify the end-to-end experience, data quality and relevant security boundaries; document setup, known limitations and actual checks.

Real OIDC login, provider integrations, scheduling, notifications and multi-user hosting are potential future work, not commitments for the initial local showcase.
