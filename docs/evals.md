# Regression tests

Run `npm run eval` to check [routing](../evals/routing/suite.json), [planning](../evals/plans/suite.json) and [reviewer](../evals/reviewer/suite.json) with real Codex sessions. Use `npm test` for local checks without a model.

## Add a case

1. Add a unique ID and a list of steps to the matching `suite.json`. Each step has a prompt and an expected result.
2. Put only synthetic project files under `project/`. The runner copies this folder for each case. The agent receives the prompt without the expected result.
3. Run `npm test`. To check one case with Codex, use a command like `npm run eval -- evals/plans AC-09`.

Use a separate folder outside the checkout for private suites.

A suite contains a small text-only project/ fixture and a sibling suite.json. Keep prompts and answer keys outside project/. Use synthetic, trusted data. Traces can contain command output and the snapshots contain full fixture text, including the plan.

## Recording

Each case gets a new temporary Git project and a new Codex thread. Steps normally continue that thread. Set `fresh: true` on a later step to keep the files and start a different thread. The runner checks the thread ID. Reviewer runs also need session journals. Use a disposable Codex profile for these runs.

The agent receives the prompt. Expected results remain in the runner. The runner records files before and after each turn, excluding .git, and captures Codex JSONL and stderr. Git history and network side effects are outside the measured state. The workspace sandbox is not a VM. Global agent instructions can affect results.

## Routing suites

The original array format uses read-only Codex. Each expected array lists new guide reads for one step, including duplicates. Order within a step does not matter.

```json
[{"id":"review","steps":[{"prompt":"Review the patch","expected":["docs/review.md"]}]}]
```

The routing prompt restricts reads to one relative cat command per file. The grader checks output against the file. An unsupported read or incomplete command yields UNKNOWN.

## Plan suites

Plan cases use workspace-write. The runner renders the shared personal defaults, workflow and plan commands as the fixture's AGENTS.md and copies the plan CLI to `src/` and the bundled guides to `skills/`. The copy pins storage to a separate temporary directory under the home directory, granted via --add-dir. Snapshots show that storage under a virtual .swarm-it/ prefix. Reserve these paths for the runner. Each fixture supports one task and one binding. Optional named seeds create a starting plan before the first prompt.

```json
{
  "mode": "plans",
  "seeds": {
    "initial": { "id": "format-price", "markdown": "# Currency\nUse EUR" }
  },
  "cases": [{
    "id": "currency",
    "seed": "initial",
    "steps": [{
      "prompt": "Replace the approved EUR decision with CHF. Leave the code alone.",
      "expected": {
        "action": "decision",
        "change": "updated",
        "contains": ["CHF"],
        "excludes": ["EUR"]
      }
    }]
  }]
}
```

| Expected field | Check |
| --- | --- |
| change | Required. absent, created, updated or unchanged. Compares active ID and Markdown. |
| task, slug | Exact ID or a generated multiword lowercase slug when slug is true. |
| action | Evidence for start, show, resume or a save reason in a successful CLI command. |
| noWrite | Reject observed start or save calls, including identical writes. |
| contains, excludes | Case-sensitive substrings in the final plan. |
| skill | Optional `plan`, `implement`, `test`, `debug` or `review`. A successful command must name the local skill file and show its complete text. Missing or truncated evidence gives UNKNOWN. This checks loading, not understanding. |
| skipSkill | Give one skill name or a list. Fail on a verified read of any listed skill. A partial read is UNKNOWN. Only observed commands count. |
| questions | Count zero or one question mark in the final answer. This cannot detect multiple decisions in one sentence. |
| planPattern | Case-insensitive Unicode regular expression for the saved plan. |
| answerPattern | Case-insensitive Unicode regular expression for the final answer. |
| answer | Required substrings in the final response. |
| files | Map of required changed paths to rules. Each rule has a multiline regular expression named pattern and optional preserveOriginal to require the original text as a contiguous substring. Other project edits fail. |

Command checks recognize direct node src/plan.mjs calls with a revision in the output. They cannot prove arbitrary shell behavior. Content checks do not judge prose quality. A manual save can leave identical Markdown. Use unchanged and action manual for that case.

### Planning scenarios

AC-18 through AC-29 cover planning, scope, decisions, risks and when to skip planning. AC-30 starts with three open decisions. An answer removes one pending decision. A fresh thread must recover 1/2 from storage, then finish at 2/2 without editing the project.

AC-31 through AC-36 use the same small price fixture. They cover a boundary check, a conversion failure, missing browser access, an intermittent symptom without logs, a direct syntax check and a test-only edit. The last case requires a passing TAP count. A successful exit alone can hide a skipped test.

Local tests replay scripted traces and run Node probes in temporary checkouts. They check the grader and file boundaries. Inspect live traces to judge whether a probe actually tests the requirement or a diagnosis follows from the evidence. Matching words in a command or response cannot establish that.

The local AC-30 test supplies scripted answers to exercise storage and grading. Live runs use model responses. Inspect the evidence to judge whether the recommendation makes sense, the agent asked a single meaningful question and the proposed checks cover real risks. Matching a keyword or counter alone cannot establish those facts.

## Results and replay

By default the runner prints results and deletes its run directory after grading, including FAIL and UNKNOWN results. Use `npm run eval -- --keep evals/plans` to print the path and keep the evidence for replay. A saved directory contains manifest.json, report.json and one directory per case. Turn N produces N.json with prompt, expected checks and snapshots, N.jsonl with events, and N.err with diagnostics. Inspect these before changing a rule. Keep the original record when correcting a suite.

Replay reads the saved checks and evidence. It replaces report.json without launching Codex. Older trace-only runs lack these snapshots and cannot be replayed directly.

- PASS means all specified checks matched.
- FAIL means a checked outcome differed.
- UNKNOWN means evidence was missing, the CLI failed or a trace could not be interpreted.

Exit codes are 0 for all passing, 1 for failures and 2 for unknown results or setup errors. The runner removes case workspaces and temporary plan stores on return or handled errors. A killed process can leave swarm-it-project-* or ~/.swarm-it-eval-* behind. A forced stop can also leave a run folder. Codex manages its own saved sessions for multi-turn cases. The runner does not delete chat history. Never use real client data. For strict isolation use a separate test profile and OS account. Prompt instructions alone cannot enforce isolation.

## Reviewer suite

Run `npm run eval -- evals/reviewer RV-01` to check delegation after a requirement changes. Review turns request a read-only sandbox and enable subagent tools. Explicit implementation steps use a fresh workspace-write session in the same synthetic checkout. Routing and planning keep them off.

- RV-01 expects a separate reviewer in each turn. The grader checks launch events, handoff paths, the child's completed report, the parent's response and distinct child IDs.
- RV-02 and RV-03 cover self-review and required independence when delegation is forbidden.
- RV-04 and RV-07 exercise an assigned reviewer, including a missing Git range. Set `assigned: true` to require full role and skill reads in the current trace.
- RV-05 starts at the three-round limit. RV-06 checks a direct question.

- RV-08 runs five steps in one temporary checkout with one approved plan. Create a legacy USD export, review it against the EUR contract, pass the report to the implementer, review the correction independently and close the cycle. Each step starts a new thread. Only implementation steps may update the plan. Only the first and third steps may change price.mjs. The file rule `"replaceOnly": ["USD", "EUR"]` accepts exactly one literal substitution and rejects any other change. The last step checks for a successful Node command with the `nodeCheck` terms in its command or output. Saving a plan or claiming success in chat is insufficient. Inspect the assertions for quality. The runner schedules the steps, so this does not measure autonomous scheduling.

### How to read a result

Use `spawns` (0 or 1), `status`, optional `handoff` paths, `answer` terms and `answerPattern`. Status lines can include Markdown emphasis or a short explanation after a dash. Conflicting statuses fail.

The Codex adapter looks up the exact parent and child IDs under the current profile's sessions folder. It checks the checkout, parent link, launch settings, read-only sandbox, file reads and final report. It records a compact summary alongside the trace so replay works without the original journals. It never needs to recover a hidden prompt.

- `direct` means the CLI exposed the handoff. The grader checks the required paths in it.
- `observed reads only` means the prompt was hidden. The grader requires evidence that the child read the role, skill and specified files. This verifies the inputs used, not the exact wording.
- Missing journal evidence yields UNKNOWN. A reused reviewer, extra launch, unauthorized edit or wrong status fails. Review the actual findings for quality. A read-only filesystem cannot rule out external side effects.

Use `implementation: true` with `fresh: true` and planning expectations for a write step. Set `includeReview: true` immediately after a delegated review to attach the previous answer as evidence. Expected outcomes stay outside the prompt. Review steps after writes must start fresh to avoid inheriting write permissions.

## Knowledge reports

The local metadata tests use the SQLite CLI with JSON output and an in-memory [synthetic index](../evals/knowledge/threads.sql). They never open a user profile. For a manual check, apply the [skill](../skills/project-knowledge/SKILL.md) to each [case](../evals/knowledge/cases.md) before consulting the [key](../evals/knowledge/expected.md). These examples are separate from live suites. Passing the SQL tests does not verify model judgment or background access.
