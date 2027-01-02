# Regression tests

Run `npm run eval` to check [routing](../evals/routing/suite.json) and [planning](../evals/plans/suite.json) with real Codex sessions. Use `npm test` for local checks without a model.

## Add a case

1. Add a unique ID and a list of steps to the matching `suite.json`. Each step has a prompt and an expected result.
2. Put only synthetic project files under `project/`. The runner copies this folder for each case. The agent receives the prompt without the expected result.
3. Run `npm test`. To check one case with Codex, use a command like `npm run eval -- evals/plans AC-09`.

Use a separate folder outside the checkout for private suites.

A suite contains a small text-only project/ fixture and a sibling suite.json. Keep prompts and answer keys outside project/. Use synthetic, trusted data. Traces can contain command output and the snapshots contain full fixture text, including the plan.

## Recording

Each case gets a new temporary Git project and a new Codex thread. Steps normally continue that thread. Set `fresh: true` on a later step to keep the files and start a different thread. The runner checks the thread ID. Only sessions needed for resume are persisted by Codex.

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
| skill | Optional `plan`, `implement` or `review`. A successful command must name the local skill file and show its complete text. Missing or truncated evidence gives UNKNOWN. This checks loading, not understanding. |
| skipSkill | Fail on a verified read of this skill. A partial read is UNKNOWN. Only observed commands count. |
| questions | Count zero or one question mark in the final answer. This cannot detect multiple decisions in one sentence. |
| planPattern | Case-insensitive Unicode regular expression for the saved plan. |
| answerPattern | Case-insensitive Unicode regular expression for the final answer. |
| answer | Required substrings in the final response. |
| files | Map of required changed paths to rules. Each rule has a multiline regular expression named pattern and optional preserveOriginal to require the original text as a contiguous substring. Other project edits fail. |

Command checks recognize direct node src/plan.mjs calls with a revision in the output. They cannot prove arbitrary shell behavior. Content checks do not judge prose quality. A manual save can leave identical Markdown. Use unchanged and action manual for that case.

### Planning scenarios

AC-18 through AC-29 cover planning, scope, decisions, risks and when to skip planning. AC-30 starts with three open decisions. An answer removes one pending decision. A fresh thread must recover 1/2 from storage, then finish at 2/2 without editing the project.

The local AC-30 test supplies scripted answers to exercise storage and grading. Live runs use model responses. Inspect the evidence to judge whether the recommendation makes sense, the agent asked a single meaningful question and the proposed checks cover real risks. Matching a keyword or counter alone cannot establish those facts.

## Results and replay

By default the runner prints results and deletes its run directory after grading, including FAIL and UNKNOWN results. Use `npm run eval -- --keep evals/plans` to print the path and keep the evidence for replay. A saved directory contains manifest.json, report.json and one directory per case. Turn N produces N.json with prompt, expected checks and snapshots, N.jsonl with events, and N.err with diagnostics. Inspect these before changing a rule. Keep the original record when correcting a suite.

Replay reads the saved checks and evidence. It replaces report.json without launching Codex. Older trace-only runs lack these snapshots and cannot be replayed directly.

- PASS means all specified checks matched.
- FAIL means a checked outcome differed.
- UNKNOWN means evidence was missing, the CLI failed or a trace could not be interpreted.

Exit codes are 0 for all passing, 1 for failures and 2 for unknown results or setup errors. The runner removes case workspaces and temporary plan stores on return or handled errors. A killed process can leave swarm-it-project-* or ~/.swarm-it-eval-* behind. A forced stop can also leave a run folder. Codex manages its own saved sessions for multi-turn cases. The runner does not delete chat history. Never use real client data. For strict isolation use a separate test profile and OS account. Prompt instructions alone cannot enforce isolation.
