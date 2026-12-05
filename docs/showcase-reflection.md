# Showcase reflection

## Purpose

Sneaker Search Labs is an experiment in **developing software with a multi-agent approach**. The sneaker search application gives that work a concrete subject: a local React dashboard and TypeScript backend use an AI agent to find Adidas Superstar and Gazelle offers by size.

The aim is to learn how a human and AI development agents make decisions, implement, review and communicate. Improving search coverage is interesting only to the extent that it serves the showcase; maximizing searches, output or token consumption is not the goal.

## What the development process showed

### Human direction changed the implementation

The first backend used Node's built-in HTTP server. During review, the owner asked whether a framework was in use and then requested an investigation of suitable alternatives. After comparing options, the AI recommended Fastify and the owner asked for that change. The migration introduced framework-managed routing and JSON parsing, and tests covered a UTF-8 request parsing issue found in the initial backend.

This is a useful example of the owner prompting the AI to reconsider an implementation choice. The original implementation was not automatically the most appropriate simply because it worked. A future development cycle should consider established libraries when choosing an approach and explain relevant trade-offs before a choice becomes embedded in the code.

### Recommendations and decisions need clear ownership

The AI recommended React and TypeScript as an option for the dashboard, alongside a Python/Streamlit alternative. The owner then explicitly chose React and TypeScript. The recommendation originated with the AI; the project's choice was subsequently confirmed by the owner. It would be inaccurate to describe React as either an entirely independent owner choice or an unapproved AI decision.

The broader lesson is that an AI recommendation can become the default direction quickly. Architecture discussions should make alternatives, reasoning and the owner's decision visible, especially when the initial recommendation shapes later implementation. Not every routine library choice needs a formal decision record.

### The multi-agent setup is not yet a demonstrated result

The repository defines seven development specialist roles and a workflow for delegation and review. **Those definitions alone are not evidence of multi-agent development.** The recorded implementation and reviews so far were performed without specialist agents; the development log identifies when no agents were used. The application has a search agent, which is distinct from the agents used to develop the application.

The owner observed that the application—at least the proof-of-concept version without login or authentication—was built in less than four hours. That rapid progress made the absence of multi-agent development easy to miss at the time. This duration is the owner's recollection, not an independently measured breakdown of active work, and it does not establish how a multi-agent approach would have compared.

To demonstrate the project's intended development approach, a future task could deliberately use appropriately scoped development specialists—for example, implementation by one role and a separate review by another—with the owner making the final decision. Record what each agent actually did, the checks and review findings, and the limitations of that evidence. Such reviews are not organizational independence and do not guarantee correctness. There is not yet a basis to claim that multi-agent development improved speed or quality.

### Retrospective conclusion

A division of labour would likely have been useful at the architecture and backend milestones, where separate perspectives could have challenged library choices, implementation behavior and security boundaries. It would have been less valuable for small changes such as adjusting an animation. This is a hypothesis, not a measured outcome: the roles were not used at those milestones, so we cannot claim they would have found the issues sooner or reduced the effort.

### Milestone approach

For an implementation milestone, the orchestrator defines a bounded scope, acceptance criteria and assignments. The owner approves material decisions; routine scoping does not require a separate approval gate. The specialist roles should be selected for the work rather than activated mechanically:

1. An **architect** can compare material design and library choices before implementation when the milestone warrants it.
2. An appropriate **implementation specialist** builds the agreed slice. A **QA specialist** reviews its behavior and tests separately, with explicit findings and checks actually performed.
3. A **security specialist** reviews the relevant boundaries when the milestone involves meaningful security risk. Other specialists participate only when their expertise is useful.
4. The orchestrator integrates findings, runs applicable checks and presents the result and unresolved trade-offs to the owner. The owner reviews and approves material decisions and merging.

At milestone completion, record roles actually used, assignments, findings, changes and checks, including where reviews shared assumptions. Record elapsed time only when observable; count concurrent work once rather than adding overlapping durations. Use at most three concurrent specialists, avoid nested delegation and shared-file conflicts, and keep minor edits proportionate. One review pass per applicable role is the default; request focused follow-up only for substantive unresolved findings, material revisions or required security decisions. This process is an experiment, not evidence that multiple agents were already used or that they improve speed or quality. The active client's instructions and tool availability still determine whether delegation can run.

The next [roadmap milestone](roadmap.md) calls for bounded QA, architecture and security reviews of the existing application. Compare their findings with issues already recorded, note which are new and whether they led to changes, and report checks actually run. This would produce concrete evidence before making broader claims about the workflow.

## The sneaker search as an experimental subject

The search prototype returned structured offers, sources and uncertainty. Early runs also produced category pages, duplicate links and pages for the wrong size. A later prompt and model produced different results, but the runs were not controlled or independently checked against all retailer pages. One run reported four shops checked while the tool trace showed page opens for only two. Valid structured output and plausible explanations do not establish that price, stock or shipping claims are correct.

Prompt, model, reasoning effort and number of web searches can be adjusted to pursue broader coverage. More extensive searches may consume substantially more tokens and increase cost, but the actual increase and any quality gain would need measurement. **More results are not the project's objective by themselves**; any further tuning should have a defined learning purpose and proportionate cost.

## Current state and limits

The owner reported that the dashboard works and GitHub Actions passes. The local app provides search criteria, user-suggested shops, a shipping preference, streamed activity and saved history. Progress and reasoning summaries are model-generated or provider-reported events, not proof of an offer. The app requires an OpenAI API key and applicable credits or billing. It is not a hosted multi-user application and its development identity is not real authentication.

Offline tests cover response parsing, backend behavior, SSE forwarding and persistence; they do not prove retailer data is accurate. The app does not enforce a maximum price, schedule searches or send notifications. History returns up to 100 records; the scroll box does not fetch more pages. The [development log](development-log.md) records the observed checks and experiments in more detail.

## Questions for a future development cycle

- When does assigning multiple specialists produce useful findings that a single agent would have missed, and what coordination cost does it add?
- How can the owner tell whether a framework or architectural choice was actively compared with alternatives, rather than adopted implicitly?
- What evidence should accompany an agent review so the owner can judge its scope and limits?
- What small, bounded search experiment would teach us something useful about result quality or cost without optimizing for maximum token use?

These are questions for the showcase, not a commitment to add features or run more model searches now.
