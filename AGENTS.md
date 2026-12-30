# swarm-it

## Repository

- Keep local suites, traces and personal notes under ignored `lab/`. Never force-add them.
- Keep prompts separate from expected outcomes. Incomplete evidence is UNKNOWN.
- Use small named functions. Separate decisions from I/O. Comment non-obvious constraints.
- Run `npm test` after code changes. Run live evaluations only on request.

## Task selection

- Use Planned Mode for planning requests and multi-stage work. Direct questions and small standalone edits need no plan.
- Run `node src/plan.mjs show` from the root for active work. On continuation check the goal, branch, status and diff. For an explicitly named existing task use `resume ID`. Clarify ambiguous matches. Never recreate a missing plan on resume.
- For new planned work use `start ID` with the full plan on stdin. Use the primary Jira key or generate an English kebab-case slug. Check collisions before reusing a plan.

## Checkpoints

Use `node src/plan.mjs save ID REVISION REASON` with the complete updated Markdown on stdin. Use the revision you read. Save automatically:

- `decision` after an agreed change, before implementation. Replace obsolete decisions. Questions and alternatives do not change the plan.
- `stage` at the end of planning, implementation, validation and review. The main agent writes checkpoints. Read-only reviewers never write.
- `manual` on a save or handoff request. Return task ID, plan path and a short resume prompt.

Keep goal, constraints, decisions, progress and next step in the user's language. Exclude secrets and transcripts. Planning or saving alone never authorizes implementation.
Use the CLI exclusively. Reconcile stale edits with the latest plan. Stop on changed selection. Report failed saves.
