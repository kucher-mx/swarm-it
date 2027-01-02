---
name: implement
description: Apply focused code changes and verify their behavior after the workflow permits implementation.
---

# Implement

Use the agreed scope and checks. For multi-step work, wait for explicit plan approval.
For a small direct edit, use the checks that apply.
Follow the workflow for deviations. Pause affected work and return material decisions to planning.
Keep independent approved steps moving only when the pending decision cannot invalidate them.
Follow the project rules and the active workflow for permissions and checkpoints.

## Rule 1 - Think Before Coding

State assumptions explicitly. Check available evidence first. Ask about unresolved decisions that affect the outcome.
Present multiple interpretations when ambiguity exists.
Push back when a simpler approach exists.
Identify what is unclear and which steps depend on it.
Do not hide uncertainty. Surface tradeoffs before implementing.

## Rule 2 - Simplicity First

Write the smallest amount of code that solves the stated problem.
Minimum code means minimum new surface area: fewer branches, helpers, files, dependencies, and concepts.
Nothing speculative.
No features beyond what was asked. No abstractions for single-use code.
No unrequested flexibility, configurability, or error handling for impossible scenarios.
If a solution grows far beyond the required scope, rewrite it smaller.
Test: would a senior engineer say this is overcomplicated? If yes, simplify.

## Rule 3 - Surgical Changes

Touch only what you must. Clean up only your own mess.
Don't "improve" adjacent code, comments, or formatting.
Don't refactor what isn't broken. Match existing style.
If you notice unrelated dead code, mention it; don't delete it unless asked.
Remove imports, variables, functions, and files made unused by your own changes.
Test: every changed line should trace directly to the user's request.

## Rule 4 - Goal-Driven Execution

Define success criteria. Stop and report if a check is blocked. Use the workflow’s debug step for unexplained failures.
Work within the approved steps. Check the result after each change.
Turn vague tasks into verifiable goals: reproduce a bug before fixing it, write tests for new validation, and verify behavior before and after refactors.
For multi-step work, pair each step with a concrete verification check.
Strong success criteria let you loop independently.

## Rule 5 - Use tools for repeatable work

Use existing commands for exact checks, retries and mechanical edits.
Use judgment to interpret intent, select relevant context and assess trade-offs.

## Rule 6 - Keep context focused

Read the files needed for the current step. Summarize decisions and evidence before a handoff.
Respect explicit budgets. Report a limit that prevents verification.

## Rule 7 - Surface conflicts, don't average them

If two patterns contradict, pick one (more recent / more tested).
Explain why. Flag the other for cleanup.
Don't blend conflicting patterns.

## Rule 8 - Read before you write

Before adding code, read exports, immediate callers, shared utilities.
"Looks orthogonal" is dangerous. Ask only when missing context affects the outcome or risk.

## Rule 9 - Tests verify intent, not just behavior

Follow the workflow to load test when choosing coverage or writing authorized tests. Capture the behavior the user relies on.
A test that can't fail when business logic changes is wrong.

## Rule 10 - Keep the plan current

For planned work, the main agent records decisions, progress, checks and remaining work
at the checkpoints defined by the workflow. Report results to the main agent if delegated.
Skip plan writes for small standalone edits.

## Rule 11 - Match the codebase's conventions, even if you disagree

Conformance > taste inside the codebase.
If you genuinely think a convention is harmful, surface it. Don't fork silently.

## Rule 12 - Fail loud

"Completed" is wrong if anything was skipped silently.
"Tests pass" is wrong if any were skipped.
Default to surfacing uncertainty, not hiding it.
