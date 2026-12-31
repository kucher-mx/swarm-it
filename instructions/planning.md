## Task plans

Use these commands for requested plans, multi-step implementation, checkpoints and continuation.
Skip writes for read-only requests. Saving a plan does not authorize implementation.

### Select a task

Run this command from the target Git working directory. Keep that directory unchanged.
For the other commands below, replace only the final word `show`.

```sh
{{CLI}} show
```

- Check the active goal, branch, status and diff. Use `list` to find task IDs without switching.
- Use `resume ID` for an explicitly named existing task. Never recreate a missing plan on resume.
- For new work use `start ID` with the full Markdown plan on stdin. Use a supported key such as SHOP-123 only for the primary task identified by a link or explicit assignment. For unsupported IDs such as #42, keep the link in the plan and use a local ID. Ignore control labels, examples and related issues. Otherwise use the requested local ID or generate a concise English kebab-case slug. Clarify ambiguous matches.

### Save progress

Use `save ID REVISION REASON` with the full updated Markdown on stdin and the revision you read.

- `decision` after an agreed change, before implementation. Replace obsolete decisions. Discussion alone changes nothing.
- `stage` at the end of planning, implementation, validation and review. Only the main agent writes checkpoints.
- `manual` on a save or handoff request. Return the ID, path and a short resume prompt.

Keep goals, constraints, decisions, verified progress and next steps in the user's language.
Exclude secrets and transcripts. Reconcile stale edits with the latest plan.
Stop on conflicting selection or denied access. Report failed saves.
Never put fallback plans or swarm-it configuration in the target repository.
