# Codex profile

[Setup and examples](../README.md#connect-codex)

## What sync changes

1. The adapter checks `CODEX_HOME` or uses `~/.codex`. A nonempty `AGENTS.override.md` takes priority over `AGENTS.md`. If an override hides an existing installation, setup stops.
2. The [release builder](../src/runtime.mjs) reads `src/plan.mjs`, the top-level `.mjs` files in `src/plans/`, the [workflow](../instructions/workflow.md), the [checkpoint rules](../instructions/checkpoints.md) and the files listed in `guideFiles`. Their contents and the Node path determine the release folder name. A change to the [personal defaults](../instructions/global.md) or [routing rule](../adapters/codex/global.md) updates the profile block.
3. The [adapter](../adapters/codex/profile.mjs) checks the release files, backs up the previous profile text and updates the block between `swarm-it:begin` and `swarm-it:end`. It stops if someone edited the block by hand.
4. New chats get the guide path. The guide includes the full path to Node. After changing Node versions, check the setup with `./swarm-it codex preview` and `./swarm-it codex status`.

| Path inside the profile | Contents |
| --- | --- |
| `.swarm-it/releases/<version>/` | Installed guide, planner, reviewer role, skills and review references |
| `.swarm-it/backups/` | Previous profile text and file permissions. Keep these backups private |
| `.swarm-it/activation.json` | Original instructions, target file and last installed block |

When adding a new skill or reference, include its path in `guideFiles` and link it from the workflow or its parent skill. Sync copies only listed files. The guide points to this release, so older chats may keep using older rules.

Sync leaves `config.toml`, PATH and project files alone. There is no automatic rollback to an older release.

## Check your setup

Run `./swarm-it codex doctor` from the swarm-it folder. It shows Node, Git, the Codex executable, the profile and the Git project for the current folder. It tests that a local sandbox can write to a temporary folder and cannot write next to it. This does not call a model or check a specific chat's permissions or MCP servers.

On macOS, the adapter first looks for Codex inside ChatGPT.app in `/Applications` and `~/Applications`. It then tries `codex` on PATH. Diagnostics and live evals use this executable. The planner only needs Node, Git and sh.

Open a new chat in the target Git project and ask the agent to check read access.

> Read the swarm-it guide and run only the list command. Show the project, branch and active task ID. Do not change any files.

An empty list is normal for a new project. To test saving, follow the [two-chat example](../README.md#try-two-chats).

The status command returns exit code 0 for an active profile, 1 for a missing setup or an available update, and 2 for an error.

## Independent review

The main agent uses the client's delegation tool. It sends the commands for the pinned role and skill to a fresh agent in the target checkout. Sync does not register a native TOML agent, change model settings or enable subagent tools. The model and effort follow the environment.

The role, read-only behavior and round limit are instructions. They rely on the agent following the workflow. The client controls actual permissions and context isolation. If it cannot start a fresh reviewer, the main agent must disclose self-review or stop when independence is required. A filesystem sandbox alone does not protect external services.

## Read-only knowledge reports

The [skill](../skills/project-knowledge/SKILL.md) runs only on request. Sync installs the skill without creating a schedule. Keep schedules, repository allowlists and excluded thread IDs private.

The optional [metadata query](../adapters/codex/knowledge.sql) targets the local Codex state index. It depends on an internal schema. Open the index read-only, bind the verified local project ID, its primary root, the start time and comma-separated reporting thread IDs. Reject missing parameters before invoking the query. A workspace may include additional directories. Never include those by association. Verify thread metadata again in the client. A missing index, schema mismatch or unavailable history means incomplete coverage. A local index cannot prove that all remote work is present.

Read only rows marked `candidate`. An `UNKNOWN` row has no thread ID. Report incomplete coverage for that root even if other candidates are usable. The marker covers missing source or timestamp information in otherwise eligible rows.
