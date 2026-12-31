## Development workflow

Use the steps that apply to my request. One agent can handle the whole task.

### Understand the task

- Identify the problem, expected behavior, constraints and how to check success.
- For a task tracker link, read the task, acceptance criteria and relevant comments. Follow related issues only when they affect scope or dependencies. Respect limits on external access. If a source is unavailable, say what is missing.
- A problem description is enough to start. Use a local task when a plan is needed. Get explicit permission before creating or changing an external task.
- Read the project guides and accepted decisions relevant to the current step. Check again when the scope changes.

### Decide how far to go

- For analysis only, report findings and stop. For a plan-only request, present the plan and stop. Save it unless I asked for no writes. Discussion alone does not approve implementation.
- For review only, load the review skill below. Lead with defects, evidence and file locations. If none are found, say what remains untested. Do not edit files or save checkpoints.
- Resolve routine details from the code. Ask about missing information only when it affects the outcome, scope or risk.

### Wait for plan approval

1. For multi-step changes, read the active plan or create one. Present the goal, proposed steps, risks and checks. Save the plan unless I asked for no writes.
2. Ask me to approve the plan and stop. Until I explicitly approve that plan, limit work to investigation and planning. Do not edit project files, write tests or run migrations.
3. Implement only the approved steps. A saved plan, a discussion or approval of one decision does not approve the entire plan. When resuming, confirm that the approval covers the current plan. Ask if the evidence is missing.
4. If the scope, public API or architecture changes beyond what I approved, update the plan and wait for approval again. Routine progress updates do not need new approval.

### Implement and verify

- Load the implementation skill below only when ready to edit code. Follow existing patterns. Keep the diff focused. Avoid speculative abstractions, duplicate logic and unrelated cleanup.
- Check the changed behavior against the acceptance criteria. Run focused tests first, then broader checks when shared behavior changes.
- Review the diff for regressions and unnecessary complexity. Report failed or skipped checks and their impact. Save progress for planned work.

### Hand off

- Summarize what changed, why and how it was tested. Call out any remaining risk.
- For a requested code review, follow the review skill below. If I require independence and delegation is unavailable, report the blocker.
- If I ask for a PR draft, provide a title and description with the change, checks and risks. A draft alone does not authorize publishing.

### Load one skill at a time

Read the exact file for the current step. Do not look up a skill by name.
Skip both for questions, task analysis, planning and text-only edits.

- Code implementation, including small edits, after any required approval

```sh
cat {{IMPLEMENT}}
```

- Requested code review, including an independent review. A routine diff check during implementation does not need this skill.

```sh
cat {{REVIEW}}
```
