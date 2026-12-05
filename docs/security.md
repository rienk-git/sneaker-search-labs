# Security

The initial application is local. Its fixed development identity is not authentication or an authorization boundary and must not be presented as suitable protection for a hosted or multi-user deployment. Scope search records by the local user through the backend so a real identity can be introduced later; that scoping alone does not secure access.

Keep the OpenAI API key in local server configuration, such as an ignored `.env` file. Do not send it to the browser or include it in repository files, logs, prompts or error responses. Provide an example configuration without real secrets when implementing setup. Avoid logging sensitive inputs and sanitize errors.

Vite serves the dedicated dashboard directory and dependencies, not the repository root, and denies configured SQLite paths and common sidecars. The backend rejects database paths in Vite-served directories. New database files are created with owner-only POSIX permissions; existing files retain their previous permissions. Custom database names are not automatically all ignored by Git: place them in the ignored `.local/` directory or add an explicit ignore rule. These measures do not make a local development server suitable for public or multi-user use.

Treat retailer pages and agent outputs as untrusted. Validate the structure of results and handle missing or uncertain information explicitly. Show source links and check times where available; schema validity does not prove that an offer, sale price or size is correct. Respect retailer access restrictions and do not bypass access controls.

If real OIDC sign-in is added, design and review the provider flow, server-side application sessions, authorization and session expiry, logout and revocation before exposing the app. A provider refresh token is not necessarily needed for sign-in alone; if future delegated access requires tokens, keep them protected on the server and never expose them to the browser. Account linking and behavior on provider account changes remain open decisions.
