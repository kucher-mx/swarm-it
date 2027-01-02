# swarm-it

Save a task plan in one chat and continue in another. The plan is a Markdown file on your computer. It holds the goal, decisions, progress and next steps. It does not record your chats or run in the background.

You need Git, Node.js 22 or later and a shell that supports `sh`. Tested on macOS. You can use the planner without an AI client. There are no packages to install.

## Start here

Open the swarm-it folder. Replace the example path if you keep it somewhere else.

```sh
cd ~/code/myProjects/swarm-it
./swarm-it help
```

| I want to | Where to start |
| --- | --- |
| Use Codex Desktop | [Connect Codex](#connect-codex) |
| Use another agent | [Share the guide](#share-the-guide) |
| Try the planner without AI | [Work from the terminal](#work-from-the-terminal) |
| Apply changes to rules or code | [Update swarm-it](#update-swarm-it) |
| Understand what stays on disk | [Files and cleanup](#files-and-cleanup) |
| See what works and what comes next | [Roadmap](#roadmap) |

## Connect Codex

Run these commands in the swarm-it folder, or ask Codex to run them there.

```sh
./swarm-it codex preview
./swarm-it codex sync
./swarm-it codex status
```

1. Check the file and instructions shown by `preview`. This step changes nothing.
2. Run `sync` to install or update the planner. It backs up your profile instructions before changing them. Running it again with the same files does not add another block.
3. If you see `active`, open a new chat in the Git project you want to work on.

### Try two chats

In the first chat, ask for a plan.

> Save a plan called refactor-product-card. Keep the current API. Do not change the code yet. Show the task ID and plan path.

After you agree on a change, ask the agent to save it.

> We agreed to move price formatting into a separate function. Update the plan only.

Open a new chat in the same working folder on the same branch.

> Read the current plan and tell me what we agreed on. Do not change any files.

The agent should find both decisions. In another worktree, ask it to resume `refactor-product-card` by name.

The rules ask the agent to save agreed decisions, completed stages and explicit checkpoints. Questions and small edits do not need a plan. Saving a plan does not grant permission to implement it. The agent decides when to run the commands. Ask it to run `plan show` to verify a save.

## Personal workflow

- [Personal defaults](instructions/global.md) apply across projects. They cover communication, scope and permission to publish.
- [Workflow](instructions/workflow.md) tells the agent how far to go. Start with a task link or a problem description. Analysis, review and a PR draft each have their own stopping point.
- [Checkpoints](instructions/checkpoints.md) handles the saved state of a task. Codex loads the workflow and plan commands together when needed.

For multi-step work, the agent must show the plan and wait for your approval before editing project files. This applies even if you start with “Implement this feature.” A change to the agreed scope needs fresh approval. This is an instruction to the agent, not a file lock.

For example, “Review this change” calls for findings only. “I approve this plan. Implement it and draft a PR” allows the agreed changes and checks. It does not allow a push or publication.

### How skills work

The workflow names the exact files to read. You can describe the job in your own words.

| Request | What the agent should do |
| --- | --- |
| “Plan this change.” | Read [plan](skills/plan/SKILL.md), resolve open decisions, save the plan and wait. |
| “What does the current plan say?” | Read the saved plan. Skip the planning interview. |
| “Revise the design to support offline use.” | Revisit affected steps with plan. Explain the changes and risks. |
| “I approve the plan. Implement it.” | Read [implement](skills/implement/SKILL.md), make focused edits and check the result. |
| “Add this one export.” | Read implement and check the small edit without creating a plan. |
| “Review my changes.” | Check local changes and report verified defects without edits. |
| “Check rounding and zero prices. No edits.” | Use [test](skills/test/SKILL.md) to choose and run checks. Report expected and actual values. |
| “Find out why the price sometimes goes stale.” | Use [debug](skills/debug/SKILL.md) to narrow the cause without editing files. |
| “Run node --check price.mjs.” | Run the permitted command directly. Skip both skills. |

### Testing and debugging

The main agent reads these skills on demand. They do not start extra agents or install test tools. The plan identifies risks. For a verification request, the agent reads test before choosing checks or reporting a blocker. It can skip this step when you only ask it to run an exact command and report the result. Debug investigates an unexplained failure. Review reports gaps and leaves edits to authorized work.

For example, ask “Check the cart after two quick edits. Do not change files.” If the first run fails and a retry passes, expect both results and any missing evidence. A build cannot prove that the browser showed the right price. If browser access is missing, that check stays blocked.

Ask explicitly for a regression test to allow test edits. A request to verify or investigate alone gives no permission to fix the product. For an approved fix, compare the same behavior before and after when possible.

### Planning a change

Start with a task link or describe the problem. For example, “Plan a fix for the old price flashing after a save. Leave the code alone.” The agent checks the evidence before deciding whether the cause is local state, a cache or the server.

- The agent looks up facts, then asks one question at a time with a recommendation and a reason. It explains changes to the decision count. For example, choosing an amount without a currency code removes the question about which code to display. Progress can move from 0/3 to 1/2.
- The [template](skills/plan/references/plan-template.md) guides the detailed plan saved outside the checkout. It covers affected files, decisions, steps, risks and expected results. Chat shows the important choices and a link. Ask for the full plan to see implementation details.
- The agent keeps planning independent steps while a decision is open. A new chat can read the remaining questions from the saved plan. Ask for planning without saving if you want a read-only session.
- Completing the interview does not approve implementation. After approval, routine adjustments go into the plan. Material changes require approval for affected work. Only previously approved steps that remain valid can continue.

### Reviewing a change

Review accepts local changes or a Git range such as `main..HEAD`. It loads [specific checks](skills/review/references/) as needed. A remote PR link alone needs a checkout and a resolved range. For example, “Independently review main..HEAD against the agreed plan. Do not edit files.”

1. The main agent sends one fresh [reviewer](agents/reviewer.md) the target, requirements, constraints and relevant checks in a message. There is no handoff file.
2. The reviewer reads the [review skill](skills/review/SKILL.md), checks evidence and reports defects separately from risks that need testing. It cannot delegate under these rules. It must leave files and plans alone.
3. The main agent checks each finding. A review-only request ends with the report. If a fresh reviewer is unavailable, expect a disclosed self-review or a blocked report when independence is required.

During approved implementation, the main agent decides when risk justifies review. It can fix confirmed defects within scope. Material changes still need approval. Each repeat uses a fresh reviewer focused on the fixes and affected code.

The automatic limit is three attempts per logical stage in a development cycle, including the first. The report lists remaining risks and any fixes without independent recheck. To continue, say for example, “Start another cycle for the remaining price checks. Leave the refactor out.” A new thread alone does not start a new cycle.

Codex sync copies these files into a private release. It does not register new slash commands, replace installed skills or turn them off. Other instructions can still apply. Edits to an original skill outside swarm-it do not update our copy.

## Share the guide

```sh
./swarm-it guide
```

Give the output to an agent that can run shell commands in your project. It includes the local paths to the planner and skill files. The agent needs read access to those paths. Agents can share a plan if they can access the same project and storage folder.

Only Codex has an automatic setup command. There is no Claude Code adapter yet. We have not tested Claude Code. There is no published npm package or supported npx command.

## Work from the terminal

Open the Git project that owns the task. Running the planner in the swarm-it folder will select swarm-it itself. The variable below is a shortcut for the current terminal session.

```sh
SWARM="$HOME/code/myProjects/swarm-it/swarm-it"
"$SWARM" plan list
printf '%s\n' '# Product card' 'Keep the current API.' | "$SWARM" plan start refactor-product-card
"$SWARM" plan show
```

A new project has an empty list. The output from `show` includes the task ID, file path, plan text and a revision that identifies the current text.

| Command after `"$SWARM" plan` | What it does |
| --- | --- |
| `list` | Show task IDs and the current selection without switching tasks |
| `show` | Read the selected plan |
| `start ID` | Create and select a task. Supply the full plan through standard input |
| `resume ID` | Select an existing task. A missing task stays missing |
| `save ID REVISION REASON` | Replace the entire plan with the text from standard input |

To update the example, run the first line. Copy the returned revision into the second command in place of `REVISION`.

```sh
"$SWARM" plan resume refactor-product-card
printf '%s\n' '# Product card' 'Keep the current API.' 'Extract price formatting.' |
  "$SWARM" plan save refactor-product-card REVISION decision
```

Use `decision` for an agreement, `stage` for a completed step or `manual` for a requested checkpoint. **Every save replaces the full plan.** The planner does not keep a version history.

## Rules and limits

- Use the primary task key, such as `SHOP-123`, or a local ID such as `refactor-product-card`. Use lowercase English letters, digits and single hyphens for local IDs. For an unsupported key such as `#42`, use a local ID and keep the link in the plan. The planner does not fetch tasks.
- Two chats on the same branch in the same working folder share a selection. Switching tasks in one chat changes the selection for both. Use separate Git worktrees for parallel tasks.
- Each task ID has one plan per project. Branches and worktrees can share that plan. If another writer saves first, read the latest text and merge your changes before saving again.
- Standard GitHub SSH and HTTPS origin URLs let local clones share plans. Other projects use the path of the shared Git directory. Moving such a clone can change its identity. With a detached HEAD, the selection uses the commit.
- Keep secrets and transcripts out of plans. There is no automatic backup of plans or sync between computers.
- If a write fails, report it. Do not put a backup plan in the project. Connecting Codex does not expand sandbox permissions.

## Update swarm-it

Codex uses an installed copy. Edit the source files in this checkout. Run the following commands here, then open a new chat after the status reads `active`. You do not need to commit or push.

```sh
npm test
./swarm-it codex preview
./swarm-it codex sync
./swarm-it codex status
```

| What changed | What to do |
| --- | --- |
| [Personal defaults](instructions/global.md), [workflow](instructions/workflow.md) or [checkpoint rules](instructions/checkpoints.md) | Sync Codex. Give other agents the new output of `guide` |
| [Reviewer role](agents/reviewer.md), [skills](skills/) or their references | Sync Codex and open a new chat. The portable guide points to the source files directly. |
| [Codex routing rule](adapters/codex/global.md) | Sync Codex |
| [Plan commands](src/plan.mjs), [storage code](src/plans/) or the Node path | Sync Codex. The local command uses the current code on its next run |
| Docs, tests, evals, project AGENTS.md or diagnostics | No sync needed |

## Files and cleanup

| Location | What it holds |
| --- | --- |
| `~/.swarm-it/projects/.../tasks/ID/plan.md` | Your plan. Keep it when moving to another computer |
| `~/.swarm-it/projects/.../state/` | The selected task for each worktree and branch. Old selections stay on disk |
| `~/.codex/.swarm-it/` | Installed releases, profile backups and the activation record. Avoid manual edits |
| `swarm-it-run-*` in the system temporary folder | Temporary eval output. The runner deletes it unless you use `--keep` |

Use `SWARM_IT_HOME` for a different plan store or `CODEX_HOME` for a different profile. To disconnect Codex, run `./swarm-it codex remove`. This removes the managed rule and activation record. It keeps plans, old releases and backups. Do not delete folders by pattern while other sessions may use them.

## Troubleshooting

| Message | Meaning |
| --- | --- |
| `inactive` | This profile has no active setup. Check the target with `preview` |
| `update available` | The checkout and installed copy differ. Review the change and run `sync` |
| `No task selected` | Use `list`, then `resume` or `start` in this worktree and branch |
| `Task already exists` | The ID is taken. Check the existing task before resuming |
| `Active task changed` or `Stale revision` | Read the latest selection and plan before saving again |
| `Managed block changed` | Someone edited the installed rule. The update stopped to protect those edits |

See [Codex setup and diagnostics](docs/codex-integration.md) for `./swarm-it codex doctor` and backup details.

## Development

[swarm-it](swarm-it) routes commands. [src/plans](src/plans/) handles Git and files. [src/runtime.mjs](src/runtime.mjs) builds a planner release. [adapters/codex](adapters/codex/) connects Codex.

### Check a change

Run `npm test` for local checks. This validates the shared suites without calling a model.
Run `npm run eval` when you want real Codex sessions. This uses your quota.

| Command | What runs |
| --- | --- |
| `npm run eval` | All three shared suites in [evals](evals/) |
| `npm run eval -- evals/reviewer` | Reviewer suite, including the implementation cycle |
| `npm run eval -- evals/plans` | Planning only |
| `npm run eval -- evals/routing AC-05` | One routing case |
| `npm run eval -- --keep evals/plans AC-09` | One case and a saved trace for debugging |
| `npm run eval -- --replay /path/to/run` | A saved run without a model call |

The runner prints the results and removes its workspaces and temporary reports, even when a check fails. Use a disposable Codex profile for reviewer runs. Codex keeps the session journals used to verify delegation.
Use `--keep` before the suite path to keep reports and traces outside the checkout.
Delete saved runs when you finish debugging. See [how to add a case](docs/evals.md).

## Roadmap

### Foundation

- [x] Use one local CLI to list, create, read, resume and save plans across chats.
- [x] Keep plans outside the checkout. Track the selected task per worktree and branch. Reject stale writes.
- [x] Share the planning guide across clients. Keep Codex setup, updates and removal in its adapter.
- [x] Keep synthetic cases in Git. Run local checks without a model. Clean up live runs by default and keep traces on request.

**Next milestone** — evaluate one repeatable check for a hook. Keep a manual command and add automation only if it prevents a real omission.

### Instructions and skills

- [x] Define the steps from a task to a pull request. Separate acceptance criteria, open questions, approved scope and checks. A request for a plan must stop before implementation.
- [x] Keep the global rule short. Load only the guides needed for the current step. Test both when to load a guide and when to skip it.
- [ ] Keep task progress in the plan. For decisions that affect future tasks, record the reason, alternatives and trade-offs in an architecture decision record (ADR). Keep personal notes separate from team-approved decisions.
- [x] Add a focused implementation skill and a read-only review skill. Give it the requirements, relevant decisions and diff. Ask for concrete defects, evidence and missing tests. Review third-party skills before adopting them.
- [x] Add risk-based testing and debugging skills with separate permissions for checks, test edits and fixes.
- [ ] Add separate simplification or PR skills only if the current workflow leaves recurring gaps.
- [x] Explain complex changes with a short before-and-after diagram. Keep project text in plain English and reply in the user's language.
- [ ] Add a regression case for each new behavior. Compare the result with the previous version before changing the shared rules.

### Agent roles

- [x] Separate the reviewer role from the review method. Give the main agent control over handoffs, follow-up checks and the round limit.

Only the reviewer has a separate agent definition. The main agent handles the other responsibilities below and reads skills as needed.

| Role | Input | Expected result |
| --- | --- | --- |
| Analyst | Task, comments and relevant code | Requirements, unknowns and risks |
| Planner | Requirements and existing decisions | Small steps, dependencies and checks |
| Implementer | Approved step and files in scope | A focused change and a summary |
| Tester | Acceptance criteria and changed behavior | Test results, failures and gaps |
| Reviewer | Diff, requirements and constraints | Findings with file locations and evidence |
| Coordinator | Task plan and reports from other roles | Resolve conflicts, verify the result and save the checkpoint |

- [ ] Define each role's allowed tools and files. Pass only the goal, scope, constraints, relevant references and expected output. Keep one writer for the shared plan.
- [ ] Run independent work in separate Git worktrees. Agree on shared interfaces first. Check for merge conflicts and run tests on the combined result.
- [ ] Split large changes into small PRs. Use stacked PRs when a change depends on an earlier one. Keep human review for architecture, permissions and other high-risk changes.
- [ ] Compare models on the same tasks using correctness, time and cost. Support a default model, role preferences and per-task overrides only where the client allows them. Report unavailable models and any fallback.

### Hooks and client support

- [ ] Use hooks for repeatable checks tied to a real event. Define the trigger, permissions and failure behavior. Keep a manual command for clients without that hook.
- [ ] Check which features each client supports before adding automation. Keep model selection, agent launches and hook registration in the client adapter.
- [ ] Add a Claude Code adapter when needed. Verify that a plan saved in one client can be resumed in the other.
- [ ] Measure slow checks before optimizing CI. Keep quick local tests separate from live runs that use model quota.

Ideas from [Tenacity's talk](https://www.youtube.com/watch?v=RalmNmestOU) include [splitting work](https://www.youtube.com/watch?v=RalmNmestOU&t=282s), [recording decisions](https://www.youtube.com/watch?v=RalmNmestOU&t=492s), [smaller reviews](https://www.youtube.com/watch?v=RalmNmestOU&t=634s) and [visual explanations](https://www.youtube.com/watch?v=RalmNmestOU&t=1176s).
