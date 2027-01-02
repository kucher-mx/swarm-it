---
name: plan
description: Create or revise an implementation plan, resolve product and technical decisions, and define risk-based checks before approval.
---

# Plan one task

Follow the workflow for approval and the checkpoint guide for storage.
Stay in the target project. Only write the task plan, and only when writes are allowed.
Do not implement changes, write tests, run migrations or update external tasks.

## Check the problem and the proposed fix

- Start with the user's goal, current behavior, expected outcome and scope. A problem description is enough.
- Separate requirements from suggested solutions, including the user's suggestions. Check whether the evidence supports the reported cause. Label hypotheses and say what would confirm them.
- Inspect the closest relevant code, tests and project rules. Check whether the platform, framework, existing code or configuration already covers the need. Identify which layer owns the behavior.
- Follow a dependency into a contract, consumer, other repository, design, history or task tracker only when it could change a decision. Respect access limits. Stop when the evidence is sufficient. Keep conclusions and source locations, not raw logs.
- Verify existing paths, symbols and commands. Label proposed additions and unverified facts clearly.

## Resolve decisions

Use project conventions for routine choices and record the result in the affected step.
Compare real alternatives only when behavior, scope, complexity, architecture, risk or maintenance cost differs materially. Explain the trade-off and recommend the simplest complete solution.

1. List decisions that still need the user after research. Restore resolved and open decisions from the matching plan. Count each decision once. Exclude hypothetical branches and routine choices.
2. Before each question, show **X/Y resolved, Z remaining** in the user's language. Y counts resolved and currently open decisions. Z includes the current question.
3. Before waiting, checkpoint the draft and open decisions if writes are allowed and the plan has changed. Ask one question. Recommend an answer and give the reason. Resolve prerequisites first. Wait for the reply before asking another question. A follow-up on the same decision does not increase the count.
4. After each answer, record the decision, revise dependent steps and checks, and remove obsolete options. Recalculate the total and explain any change. If one answer removes a pending question from a set of three, report 1/2 resolved, 1 remaining.
5. Keep the X/Y count and remaining decisions in the plan for the next thread. When the interview ends, show the final count. If no decisions needed user input, skip the interview.

For each blocker, name the affected steps, the missing evidence or decision and what would unblock them. Keep planning independent work. Document non-blocking assumptions and how to verify them. Never convert missing evidence into an approved decision.

## Write and check the plan

Read [the plan template](references/plan-template.md) before drafting or revising the full plan. Resolve it from the directory of this SKILL.md without changing the project working directory.
Keep one detailed plan for the next implementer. Preserve completed work and distinguish approved steps from proposed changes.

- Map every acceptance criterion to a step and an observable check. Review existing coverage. Prioritize likely failures and high-impact regressions. Explain what to verify, why it matters and the expected result. Leave test implementation and execution to the testing stage.
- Verify that another agent can continue from the plan without the chat. Check for conflicting decisions, unverified assumptions, unsupported paths and work outside scope.
- Save through the checkpoint guide unless writes are forbidden. If still blocked, label the draft and ask the next blocking question. Do not ask for approval of unresolved work.
- In chat, summarize the goal, stages, important choices and reasons, risks, dependencies and checks. Link the saved plan when available. On revision, focus on what changed and why. Show the full plan on request.
- Return to the workflow for approval. Answering questions or saving the plan never starts implementation.
