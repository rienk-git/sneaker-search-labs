# Architecture

## Purpose and scope

Sneaker Search Labs is a local showcase application that uses an AI agent to find Adidas sneaker sale offers. Initial searches cover Superstar and Gazelle with a user-selected shoe size. The dashboard presents offers, their sources and uncertainty; it does not imply that every listed size or price has been independently verified.

## Initial design

```mermaid
flowchart LR
    User[User] -->|Choose model and size| UI[React dashboard]
    UI -->|Start search and retrieve history| API[Local TypeScript backend]
    API -->|SSE progress and search results| UI
    API -->|Use local user identity| Identity[Development identity]
    API -->|Save and retrieve searches| Facade[Persistence facade]
    Facade --> DB[(SQLite)]
    API -->|Run structured search| Agent[AI agent]
    Agent -->|Search for offers| Web[Web search and sources]
    Web -->|Search evidence| Agent
    Agent -->|Structured offers and sources| API
```

1. A React and TypeScript dashboard collects search criteria, including user-added shops and an optional checkbox to look for shops that ship to the selected country, starts a search and displays progress, offers and previous searches. Unknown shipping eligibility remains visible as unconfirmed.
2. A local Fastify and TypeScript backend starts an AI search with an appropriate web-search tool. It holds the API key server-side and communicates observable progress with server-sent events (SSE).
3. The agent returns a structured offer response. The backend validates its shape and preserves source links, price and currency when available, size availability, evidence or uncertainty, and when information was checked. The exact contract remains to be designed.
4. SQLite persists search requests, status and results. A narrow persistence facade exposes application operations such as saving and listing searches; SQLite-specific code stays behind that boundary so another storage implementation can be introduced later.
5. A fixed local development identity scopes saved searches. An identity boundary should permit a future OIDC implementation without making the development identity a claim of real authentication.

Progress events describe events the application can actually observe; they must not invent retailer checks or agent actions. Search and model access may incur API charges. SSE transports updates but does not by itself guarantee that a search continues after a client disconnects; lifecycle and reconnect behavior remain to be decided.

## Open decisions

- The search tool and model, their cost and the evidence they can return; verify that they can find relevant offers and support claims about size and prices.
- The precise result schema, including unknown values, timestamps and treatment of sale claims and shipping.
- SQLite persistence details, runtime tooling and schema migrations. The backend uses Fastify and its SSE plugin.
- The initial backend streams start and completion or failure on a POST response and continues if the client disconnects. A persisted running search not active in this process is reported as unknown rather than incorrectly shown as active; its database record is not automatically changed. Reconnect behavior remains open.
- Initial target market, supported size systems and the definition of a sale offer.
- Future OIDC provider selection, real session management, account linking and whether any provider tokens need to be retained. No real login is part of the initial local identity.

Do not add a workflow framework, scheduled monitoring or a multi-agent system unless a concrete requirement justifies it.
