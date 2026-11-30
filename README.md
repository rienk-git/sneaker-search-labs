# Sneaker Search Labs

An exploratory project for an agent-assisted dashboard comparing Adidas Superstar and Gazelle offers by variable shoe size. The first version, data sources, target market and architecture are yet to be defined.

Project conventions are in [AGENTS.md](AGENTS.md); the specialist setup is described in [docs/agent-workflow.md](docs/agent-workflow.md). See the [roadmap](docs/roadmap.md) and [development log](docs/development-log.md) for current status.

## Development tools

[mise](https://mise.jdx.dev/) manages the project Python version. Run `mise install` from the project directory, then use `mise exec -- python --version` (or activate mise in your shell) to use it. Python is available for tasks that need it; it does not prescribe the application's implementation language.
