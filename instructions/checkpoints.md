## Task checkpoints

Use these commands for requested plans, multi-step implementation, checkpoints and continuation. Only the main agent writes checkpoints.
Skip writes for read-only requests. Read the matching plan before continuing. Showing a plan or saving progress does not require the plan skill. Saving a plan does not authorize implementation.

### Select a task

Run this command from the target Git working directory. Keep that directory unchanged.
For the other commands below, replace only the final word `show`.

```sh
{{CLI}} show
```

- Check the active goal, branch, status and diff. Use `list` to find task IDs without switching.
- Use `resume ID` for an explicitly requested switch to an existing task. Never recreate a missing plan on resume.
- For new work use `start ID` with the full Markdown plan on stdin. Use a supported key such as SHOP-123 only for the primary task identified by a link or explicit assignment. For unsupported IDs such as #42, keep the link in the plan and use a local ID. Ignore control labels, examples and related issues. Otherwise use the requested local ID or generate a concise English kebab-case slug. Clarify ambiguous matches.

### Save progress

Use `save ID REVISION REASON` with the full updated Markdown on stdin and the revision you read.

- `decision` when the user chooses or changes a requirement, even if the same save revises the plan. Save before implementation. Replace obsolete decisions. Save the remaining questions and updated count. Discussion alone changes nothing.
- `stage` for drafts, revisions or progress updates only when there is no new user decision.
- `manual` on a save or handoff request. Return the ID, path and a short resume prompt.

Preserve approval evidence for unchanged steps. Mark proposed changes and blocked steps separately.
Keep goals, constraints, decisions, verified progress and next steps in the user's language.
For planned implementation, save the stage, cycle and review attempts before each launch. On resume, restore the count. Keep only material findings, checks and remaining work. Record a new cycle only after the user requests it. Skip all writes for review-only tasks.
Exclude secrets and transcripts. Reconcile stale edits with the latest plan.
Stop on conflicting selection or denied access. Report failed saves.
Never put fallback plans or swarm-it configuration in the target repository.
