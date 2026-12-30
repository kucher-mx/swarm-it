## swarm-it for Git projects

Use this workflow for planning, multi-stage work, checkpoints and continuation.
Skip direct questions and small standalone edits. Follow project rules and user permissions.
Planning or saving does not authorize implementation.

### Select a task

Run this command from the target Git working directory. Keep that directory unchanged.
For the other commands below, replace only the final word `show`.

```sh
{{CLI}} show
```

- Check the active goal, branch, status and diff. Use `list` to find task IDs without switching.
- Use `resume ID` for an explicitly named existing task. Never recreate a missing plan on resume.
- For new work use `start ID` with the full Markdown plan on stdin. Only use a Jira key for the primary issue identified by URL or explicit assignment. Ignore control labels, examples and related issues. Otherwise use the requested local ID or generate a concise English kebab-case slug. Clarify ambiguous matches.

### Save progress

Use `save ID REVISION REASON` with the full updated Markdown on stdin and the revision you read.

- `decision` after an agreed change, before implementation. Replace obsolete decisions. Discussion alone changes nothing.
- `stage` at the end of planning, implementation, validation and review. Only the main agent writes checkpoints.
- `manual` on a save or handoff request. Return the ID, path and a short resume prompt.

Keep goals, constraints, decisions, verified progress and next steps in the user's language.
Exclude secrets and transcripts. Reconcile stale edits with the latest plan.
Stop on conflicting selection or denied access. Report failed saves.
Never put fallback plans or swarm-it configuration in the target repository.
