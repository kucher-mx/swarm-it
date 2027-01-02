## Development workflow

Use the steps that apply to my request. Respect explicit limits on access, edits and publication.

### Understand the task

- Identify the problem, expected behavior, constraints and success criteria.
- For a task tracker link, read the task, acceptance criteria and relevant comments. Follow related issues only when they affect scope or dependencies. Report missing evidence.
- A problem description is enough to start. Use a local task when a plan is needed. Get explicit permission before creating or changing an external task.
- Check relevant project rules and accepted decisions. Recheck them when scope changes.

### Choose the current step

Read the exact skill file shown for the current step. Reuse it while its contents are current.
Skip skill loading for direct questions, analysis alone, small text edits, showing a plan and saving progress. Continuing a planning interview uses the plan skill.

- For analysis only, report findings and stop. Discussing an option does not change the plan.
- For a requested plan, a substantial revision or a multi-step change, check the matching task first. Read the plan skill when a plan needs to be created, completed or redesigned. Skip it when resuming an approved plan without changes.

```sh
cat {{PLAN}}
```

### Approval and changes

1. Present the plan and save it unless I asked for no writes. For planning only, stop there. Before multi-step implementation, ask for explicit approval and wait. Before approval, do not edit project files, write tests or run migrations.
2. Confirm that approval covers the current steps, including after a handoff. Ask if evidence is missing. A saved plan or an answer to one question does not approve the plan.
3. Resolve routine details within the approved scope. Update the plan and continue. Do not request approval for progress updates.
4. For material changes to behavior, scope, architecture, public contracts, dependencies or risk, pause affected steps. Revisit them with the plan skill. Explain the change and request approval before executing it. Continue only approved steps that remain valid under all options. Pause any step whose independence is unclear.

### Implement and verify

Read the implementation skill for code changes, including small direct edits, after any required approval.

```sh
cat {{IMPLEMENT}}
```

Check acceptance criteria, starting with focused tests. Broaden checks when shared behavior changes.
Inspect the diff for regressions and unnecessary complexity. Save progress for planned work.

### Review and hand off

Read the review skill for a requested code review. Skip it for routine diff checks.

```sh
cat {{REVIEW}}
```

- For review only, report defects with evidence and file locations. State any gaps. Do not edit files or save checkpoints.
- For implementation, summarize changes, checks, failed or skipped checks and remaining risk.
- For a PR draft, provide a title and description with the change, checks and risks. Publishing requires explicit permission.
