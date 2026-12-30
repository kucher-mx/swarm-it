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
