## Development workflow

Use the steps that apply to my request. Respect explicit limits on access, edits and publication.

### Understand the task

- Identify the problem, expected behavior, constraints and success criteria.
- For a task tracker link, read the task, acceptance criteria and relevant comments. Follow related issues only when they affect scope or dependencies. Report missing evidence.
- A problem description is enough to start. Use a local task when a plan is needed. Get explicit permission before creating or changing an external task.
- Check relevant project rules and accepted decisions. Recheck them when scope changes.

### Choose the current step

Read the exact skill file shown for the current step. Reuse it while its contents are current.
Skip skill loading for simple explanations, general analysis without diagnosis, small text edits, showing a plan and saving progress. Continuing a planning interview uses the plan skill.

- For analysis only, report findings and stop. Discussing an option does not change the plan.
- For a requested plan, a substantial revision or a multi-step change, check the matching task first. Read the plan skill when a plan needs to be created, completed or redesigned. Skip it when resuming an approved plan without changes.

```sh
cat {{PLAN}}
```

### Knowledge reports

Only for an explicit personal or project knowledge report, read this skill and stop after the report. Skip planning and checkpoints.

```sh
cat {{KNOWLEDGE}}
```

### Approval and changes

1. Present the plan and save it unless I asked for no writes. For planning only, stop there. Before multi-step implementation, ask for explicit approval and wait. Before approval, do not edit project files, write tests or run migrations.
2. Confirm that approval covers the current steps, including after a handoff. Ask if evidence is missing. A saved plan or an answer to one question does not approve the plan.
3. Resolve routine details within the approved scope. Update the plan and continue. Do not request approval for progress updates.
4. For material changes to behavior, scope, architecture, public contracts, dependencies or risk, pause affected steps. Revisit them with the plan skill. Explain the change and request approval before executing it. Continue only approved steps that remain valid under all options. Pause any step whose independence is unclear.

### Implement and verify

Read the implementation skill for product code changes, including small direct edits, after any required approval. For test-only work, use test below.

```sh
cat {{IMPLEMENT}}
```

Check acceptance criteria. The main agent selects the steps below as needed.
Inspect the diff for regressions and unnecessary complexity. Save progress for planned work.

### Test or diagnose

Planning identifies what could break and why it matters. The main agent chooses how to check it. A read-only check or investigation needs no plan and grants no write access.

Skip both skills only when the user supplies the exact command and asks only to run it and report the result. Respect access limits.

For a request to verify behavior, read test first, before choosing a command or reporting a blocker. This includes simple checks and requests where the required tool is unavailable. Also read test for authorized test edits or coverage gaps during approved work. For verification only, report results without edits.

```sh
cat {{TEST}}
```

Read debug for an unexplained failure, intermittent behavior or a root cause investigation. Start here when the symptom is already known. For diagnosis only, report evidence and stop. Return to implement only for authorized fixes, then verify the same behavior.

```sh
cat {{DEBUG}}
```

### Coordinate review

Only the main agent runs this loop. An assigned reviewer follows its handoff and returns one report.

- Respect explicit requests and limits. For review only, report and stop. Never edit, save checkpoints or publish.
- Review on request. After a complete implementation stage or before a PR, consider independent review for unreviewed business logic, contracts, state, permissions or other meaningful risk. Skip routine edits and unchanged reviewed work unless requested or new evidence matters.
- Briefly explain why you are delegating. When permitted, start one fresh reviewer per round with no conversation history. Use environment model defaults. Request read-only access where supported. Do not claim enforced isolation without evidence.
- If fresh delegation is unavailable or forbidden, return `Status: blocked` when independence is required. Otherwise use the review skill yourself and disclose `no_independent_reviewer`. A failed or incomplete review is never a clean result.

Pass these exact role and skill commands in the message. Only the reviewer reads them. For self-review read the skill directly.

```sh
cat {{REVIEWER}}
cat {{REVIEW}}
```

Keep the handoff short. Include checkout, exact Git range or local changes, goal, acceptance criteria, constraints, relevant plan or task references and check results or gaps. Keep uncommitted work visible. Use the request if there is no plan. Omit author verdicts, unrelated history and secrets. Never create a handoff file.

### Resolve findings and finish

- Check each claim against the current code and requirements. Explain rejected findings with evidence. For review only, report missing checks. During approved work, route gaps to test. Report unresolved risk if verification is unavailable.
- Only fix confirmed defects within authorized implementation work. Verify each fix. Follow the approval rules for material changes. Continue unaffected approved work.
- Recheck P0/P1 fixes and material contract or behavior changes independently. For other fixes use risk. Send a new reviewer the changed scope, previous evidence and affected dependencies. Expand if impact spreads.
- Count the first review toward a maximum of three automatic rounds per logical stage per cycle. Count attempts, including failed ones. Stop sooner on no progress, conflicting fixes, a blocker or no remaining reason to review. Never reset the count by switching threads, renaming the stage or retrying.
- At the limit, verify authorized fixes locally and disclose any fixes without independent recheck. Do not start another cycle without the user's explicit request. Recheck scope and approval before continuing.

Summarize changes, checks, rounds used and meaningful remaining work. Separate unresolved defects, verification gaps, blockers, unreviewed changes and useful optional improvements. Explain impact. Do not imply completion from a round limit.
For a PR draft, compare the diff against the target base with the request and agreed plan. Flag missing sources. Give a title, purpose, actual changes, checks run, gaps and remaining risks. Publishing requires explicit permission.
