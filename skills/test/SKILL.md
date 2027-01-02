---
name: test
description: Choose checks by risk, verify behavior and write regression tests when authorized.
---

# Test

Start with the requirement and the behavior that would break it. Use the plan's risks, project rules and existing test commands. A review finding can point to a gap. Confirm the expected behavior before writing an assertion.

## Choose the smallest useful check

- For a calculation, check a normal input and the boundary most likely to fail.
- For shared state or an API, check a real caller and the affected error path.
- For browser behavior, use the project's browser setup when allowed. A successful build does not prove the page works.
- Run required checks and expand coverage when shared behavior or remaining risk warrants it.

## Run within scope

- For verification only, keep product and test files unchanged. Check what commands do before running them. Respect restrictions on installs, data, network access and external services.
- When test edits are authorized, follow the project's conventions. Assert the observable outcome with controlled inputs. Keep unrelated fixtures intact.
- For a fix, run the same check before and after when possible. Confirm the original failure matches the reported problem. Report any missing baseline. Never undo existing work to get one.
- Keep the first failure. Never weaken assertions, skip failures or refresh snapshots just to pass. If the cause is unclear or results vary, follow the workflow's debug step.
- A failed check alone does not authorize a fix. Return evidence to the main agent.

## Report evidence

For each meaningful check, give the command or action, expected result, observation and status.
Use passed or failed for an observed comparison, blocked for missing access or setup, skipped for an omitted check and inconclusive for insufficient or conflicting observations.
Separate a product defect from a broken test, bad data or an environment issue only when evidence supports it. State what remains unverified and why it matters.
