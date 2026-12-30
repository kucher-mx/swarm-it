# swarm-it

Trace-based evaluation of Codex instruction routing. Runs trusted local suites and checks which guides Codex actually reads during task preparation.

## Run

Requires Node.js 22+, Git, and an authenticated Codex CLI on PATH. Tested with codex-cli 0.180.0-alpha.5.1 on macOS. No package installation required.

```sh
npm test
npm run eval -- /path/to/suite
npm run eval -- /path/to/suite CASE_ID
```

The suite directory must contain a project/ directory with AGENTS.md and docs/*.md plus a sibling suite.json. Supply an array of cases with unique IDs. Each step contains a prompt and the expected list of **new reads** for that turn.

```json
[{"id":"CASE_ID","steps":[{"prompt":"Review the change","expected":["docs/review.md"]}]}]
```

Use an empty list for no new reads. Order within a step is ignored. Duplicate reads count. Only simple guide filenames with letters, digits, underscores and hyphens are supported.

## Execution contract

Each case gets a new temporary Git project and Codex session. Steps within the case resume that session by ID. Only the project is copied. The CLI receives a preparation-only prompt and uses a read-only sandbox with web search disabled. The runner requests one relative cat command per file and checks the returned text against the file, ignoring surrounding whitespace. It counts reads under docs/ only. This evaluates guide selection under constrained conditions, not compliance with guide contents.

Use synthetic, trusted projects. Separate working directories do not isolate the whole filesystem. Global agent instructions may still influence results. Live runs use your Codex quota. Single-step sessions are ephemeral. Multi-step sessions persist in Codex for resume. Temporary projects, JSONL traces, stderr logs and report.json remain local in the system temporary directory until cleaned up.

## Results

- PASS means observed reads match the expected list.
- FAIL means missing, extra or repeated reads.
- UNKNOWN means a failed command, unsupported tool or command format, incomplete evidence or a CLI error. Remaining steps of an unverified session are skipped.

The runner prints the report directory at startup. Exit statuses are 0 for a passing run, 1 for mismatches and 2 for runs containing unknown cases. Invalid inputs and setup errors abort the run.

## Planned Mode

The project instructions in AGENTS.md ask the agent to maintain a Markdown plan at agreed decisions, stage boundaries and explicit checkpoints. This is agent-driven. There is no background transcript monitor or close hook.

Run from the root of this checkout. Use Node.js 22+ and Git. The plan command returns JSON including the path, content and revision.

```sh
# Start a new plan from a local Markdown draft
node src/plan.mjs start refactor-card < draft.md
# Retrieve the selected plan
npm run --silent plan -- show
# Select an existing plan in another worktree of the same project
node src/plan.mjs resume refactor-card
# Replace the complete plan using the revision returned with the draft
node src/plan.mjs save refactor-card "$REVISION" manual < updated.md
```

- IDs are lowercase slugs or uppercase Jira keys. Save reasons are decision, stage and manual.
- Plans live in ~/.swarm-it/projects/PROJECT/tasks/ID/plan.md. Set SWARM_IT_HOME for isolated runs. The workspace must permit writes there.
- GitHub origins use a normalized owner and repository. Other repositories use a local key derived from the common Git directory. Changing the origin or moving a local-only repository can change the key.
- Selection is scoped to the worktree Git directory and current branch (commit for detached HEAD). Threads on the same checkout and branch share the selection. Use explicit resume when switching tasks. There is no automatic binding to a chat ID.
- Saves require the selected ID and a matching content revision. The CLI serializes cooperating writers with a per-task lock and replaces the plan atomically. If interrupted while holding a lock, confirm there is no active writer before removing the empty .writing directory.
