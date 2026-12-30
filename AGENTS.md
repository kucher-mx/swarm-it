# swarm-it

## Repository

- Keep shared regression cases and synthetic fixtures in `evals/`. Keep private suites, traces and generated reports outside the checkout.
- Keep prompts separate from expected outcomes. Incomplete evidence is UNKNOWN.
- Use small named functions. Separate decisions from I/O. Comment non-obvious constraints.
- Run `npm test` after code changes. Run live evaluations only on request.

## Planning

For planned work, checkpoints and continuations, run `./swarm-it guide` from the repository root and follow the shared workflow. Skip this for direct questions and small standalone edits.
Check the branch, status and diff before continuing. Keep the project selection unchanged unless the user requests a different task.
