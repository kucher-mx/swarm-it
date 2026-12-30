# Evaluation contract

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

Plan cases use workspace-write and the repository's AGENTS.md and plan CLI copied into the fixture. The copy pins storage to its own .swarm-it/. Reserve those paths for the runner. Each fixture supports one task and one binding. Optional named seeds create a starting plan before the first prompt.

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
| answer | Required substrings in the final response. |
| files | Map of required changed paths to rules. Each rule has a multiline regular expression named pattern and optional preserveOriginal to require the original text as a contiguous substring. Other project edits fail. |

Command checks recognize direct node src/plan.mjs calls with a revision in the output. They cannot prove arbitrary shell behavior. Content checks do not judge prose quality. A manual save can leave identical Markdown. Use unchanged and action manual for that case.

## Results and replay

The run directory contains manifest.json, report.json and one directory per case. Turn N produces N.json with prompt, expected checks and snapshots, N.jsonl with events, and N.err with diagnostics. Inspect these before changing a rule. Keep the original record when correcting a suite.

Replay reads the saved checks and evidence. It replaces report.json without launching Codex. Older trace-only runs lack these snapshots and cannot be replayed directly.

- PASS means all specified checks matched.
- FAIL means a checked outcome differed.
- UNKNOWN means evidence was missing, the CLI failed or a trace could not be interpreted.

Exit codes are 0 for all passing, 1 for failures and 2 for unknown results or setup errors. Temporary workspaces and runs remain local until cleaned up.
