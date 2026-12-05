# Agent workflow

The project provides seven development specialists in `.codex/agents/`: `architect`, `typescript-engineer`, `python-engineer`, `frontend-engineer`, `qa-engineer`, `security-engineer` and `devops-engineer`. They are reusable instructions, not product runtime agents or independent sandboxes. Their model and reasoning settings are intentionally omitted so they inherit the parent where supported. Verify actual client support and permissions rather than assuming them.

For an implementation milestone, the orchestrator defines scope and acceptance criteria, assigns an appropriate implementation specialist, and requests one separate QA review before presenting the milestone. Request an architect review for material design or library choices, and a security review when the milestone changes a meaningful security boundary. Select other specialists only when useful. Higher-priority client instructions and tool availability still apply; if delegation cannot run, report that limitation and the review actually performed.

Assign narrow tasks and nonoverlapping file ownership, integrate results and maintain the roadmap and development log. Use at most three concurrent specialists, no nested delegation, and isolated worktrees for concurrent writes where supported; otherwise serialize edits. Never edit shared files or lockfiles concurrently. Specialists report their scope, files, checks actually run, risks and questions. The owner approves material decisions and merging.

One review pass per applicable role is the default. After integrating findings, run appropriate verification; request a focused follow-up only for a substantive unresolved finding, a material revision, or a required security decision. Avoid repeated reviews for minor fixes or unchanged work. Small documentation, styling and maintenance changes do not need a milestone review unless their risk warrants it. A review by a separate agent is not organizational independence or a guarantee of correctness. Do not claim a role was used or a review performed without evidence.

At milestone completion, record roles actually used, scope, findings, outcomes and checks. Record time only when observable, counting overlapping work once; otherwise mark it unknown. The owner's review remains the final decision point.

Open this directory as the project root in a compatible Codex client and ask for a specialist by name. Custom agents inherit parent permissions; role instructions do not grant tools or establish a separate sandbox. The concurrency setting may depend on client support. Verify behavior in the active environment.

Repository files provide durable shared context. `AGENTS.md` records conventions; the roadmap and development log track progress and evidence. Record material decisions before ending a milestone and keep credentials and private data out of shared context.
