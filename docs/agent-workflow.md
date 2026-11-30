# Agent workflow

The project provides seven development specialists in `.codex/agents/`: `architect`, `typescript-engineer`, `python-engineer`, `frontend-engineer`, `qa-engineer`, `security-engineer` and `devops-engineer`. They are reusable instructions, not product runtime agents or independent sandboxes. Their model and reasoning settings are intentionally omitted so they inherit the parent where supported. Verify actual client support and permissions rather than assuming them.

The orchestrator selects specialists only when their expertise or independent review adds value, assigns narrow tasks and nonoverlapping file ownership, integrates results and maintains the roadmap and development log. Use at most three concurrent specialists, no nested delegation, and isolated worktrees for concurrent writes where supported; otherwise serialize edits. Never edit shared files or lockfiles concurrently. Specialists report their scope, files, checks actually run, risks and questions. The owner approves material decisions.

QA and security review independently and proportionately to the change and its risks. A review is not organizational independence or a guarantee of correctness. Do not claim a role was used or a review performed without evidence.

Open this directory as the project root in a compatible Codex client and ask for a specialist by name. Custom agents inherit parent permissions; role instructions do not grant tools or establish a separate sandbox. The concurrency setting may depend on client support. Verify behavior in the active environment.

Repository files provide durable shared context. `AGENTS.md` records conventions; the roadmap and development log track progress and evidence. Record material decisions before ending a milestone and keep credentials and private data out of shared context.
