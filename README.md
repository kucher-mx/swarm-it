# swarm-it

Two tools for coding agents. The plan CLI carries decisions across sessions. The eval runner checks how agents follow instructions by comparing traces and project files.

Requires Node.js 22+ and Git. Live evaluations also require an authenticated Codex CLI on PATH. No npm packages to install.

## Commands

| Command | Purpose |
| --- | --- |
| `npm test` | Run offline tests |
| `npm run --silent plan -- show` | Read the active plan and revision |
| `npm run eval -- /path/to/suite` | Run a trusted suite with Codex |
| `npm run eval -- /path/to/suite AC-03` | Run one case |
| `npm run eval -- --replay /path/to/run` | Regrade recorded evidence offline |

Local suites, drafts and reports belong in the ignored lab/ directory. The runner prints its temporary output directory. Live runs use Codex quota.

## Implementation map

Start with the entry point for the behavior you want to change.

| Concern | Location |
| --- | --- |
| Agent instructions and checkpoint triggers | [AGENTS.md](AGENTS.md) |
| Plan commands and stdin | [src/plan.mjs](src/plan.mjs) |
| Git identity, selection and revision checks | [context](src/plans/context.mjs), [store](src/plans/store.mjs) |
| Atomic writes and locks | [files](src/plans/files.mjs) |
| Live runs and replay | [src/run.mjs](src/run.mjs) |
| Case validation and fixture setup | [suite](src/eval/suite.mjs), [workspace](src/eval/workspace.mjs) |
| Turn recording and process flags | [collect](src/eval/collect.mjs), [codex](src/eval/codex.mjs) |
| Evidence parsing and results | [trace](src/eval/trace.mjs), [report](src/eval/report.mjs) |
| Pure checks | [routing](src/eval/routing.mjs), [plans](src/eval/plans.mjs) |

See [suite format and evidence](docs/evals.md) to add a case or diagnose a failed check.

## Plan CLI

Run from this repository. Supply the complete Markdown on stdin for start and save. Use a lowercase slug or a Jira key. The revision must come from the exact version you edited.

```sh
node src/plan.mjs start refactor-card < draft.md
node src/plan.mjs show
node src/plan.mjs save refactor-card "$REVISION" decision < updated.md
node src/plan.mjs resume refactor-card
```

The agent requests checkpoints for decisions, stage completion and manual handoffs. There is no background monitor. Use `decision`, `stage` or `manual` for the save reason.

Plans live in `~/.swarm-it/projects/PROJECT/tasks/ID/plan.md`. Set SWARM_IT_HOME to change the storage root. Writes require access to that path.

GitHub URLs resolve to the normalized owner and repository. Other repositories use the common Git directory. Moving a local clone or changing its remote may change the project key.

Selection belongs to a worktree and branch, or to a detached commit. Threads sharing that checkout share the selection. Use resume to switch tasks. The CLI checks both the selection and content revision before saving. Worktree and task locks serialize cooperating writers. After an interrupted write, check for active writers before removing a stale lock directory.
