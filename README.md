# Sneaker Search Labs

An exploratory local showcase for an AI-assisted dashboard that finds Adidas Superstar and Gazelle sale offers by shoe size. The initial design uses React and TypeScript, a local TypeScript backend, SSE for progress, and SQLite for search history.

Project conventions are in [AGENTS.md](AGENTS.md); the specialist setup is described in [docs/agent-workflow.md](docs/agent-workflow.md). See the [roadmap](docs/roadmap.md) and [development log](docs/development-log.md) for current status.

See the [architecture](docs/architecture.md), [security](docs/security.md) and [decision records](docs/adr/README.md) for the agreed direction and open decisions. Implementation has not started.

## Development tools

[mise](https://mise.jdx.dev/) manages the project Python version. Run `mise install` from the project directory, then use `mise exec -- python --version` (or activate mise in your shell) to use it. Python is available for tasks that need it; it does not prescribe the application's implementation language.
