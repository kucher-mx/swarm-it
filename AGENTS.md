# Working on swarm-it

- Keep local suites, experiments, traces and personal notes in the ignored /lab/ directory. Never force-add its contents.
- Pass only the current task to the evaluated agent. Never include expected reads.
- Treat incomplete traces as unknown. Keep tests offline unless live evaluation is requested.
- Run npm test after changing the runner or grader.

## Planned Mode

Use this workflow when asked for a plan or when implementation requires a plan. Skip it for direct questions and small self-contained edits. Planning alone never authorizes implementation.

- From the repository root, run `node src/plan.mjs show` to identify the active plan. On continuation, verify its goal, branch and progress against the request, git status, diff and relevant commits. Do not adopt an unrelated plan.
- For an existing task named by the user, run `node src/plan.mjs resume ID`. It selects that plan for the current worktree and branch. If a continuation is ambiguous, clarify which task to use. Never create a replacement for a missing plan on a resume request.
- For new planned work, automatically create a plan as soon as the goal is known. Use the primary Jira key or generate a concise English kebab-case slug from the goal. Ask only if the goal or identity is genuinely ambiguous. Run `node src/plan.mjs start ID` with the complete Markdown on stdin. A duplicate ID requires checking the existing task before continuing.
- Maintain one concise plan in the user's language. Include goal, sources, agreed constraints and decisions, steps, verified progress, open questions and next action as relevant. Replace superseded decisions. Do not store secrets, raw logs or the chat transcript.
- Automatically save after each agreed decision, before implementing the change, and at the end of each stage including planning, implementation, validation and review. Also save on explicit requests such as “збережи план”, “зроби checkpoint” or “підготуй перехід у новий тред”. A manual checkpoint is a save only. It does not approve changes or clear chat history.
- To save, pass the full updated Markdown on stdin to `node src/plan.mjs save ID REVISION REASON`. Use the exact ID and revision the edit was based on. REASON is decision, stage or manual. Never edit the file directly as an agent. If stale, reconcile with the latest plan before retrying. If the selected task changed, stop and resolve the mismatch. Never claim a save that failed.
- On manual save report the task ID, plan path and a short resume prompt. Review-only agents read the plan without updating it. The main agent owns checkpoints.
