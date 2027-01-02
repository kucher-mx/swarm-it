import { globSync, readFileSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { parseTurn } from '../../src/eval/trace.mjs'
import { codexHome } from './codex.mjs'

// Read only the two rollouts named by this turn, while the checkout still exists.
function rollout(home, id, cwd) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw Error('Invalid review thread')
  const root = join(home, 'sessions')
  const files = globSync('????/??/??/rollout-*-' + id + '.jsonl', { cwd: root })
  if (files.length !== 1) throw Error('Missing or ambiguous review journal')
  const lines = readFileSync(join(root, files[0]), 'utf8').trim().split('\n')
  const events = lines.map(line => JSON.parse(line))
  const meta = events[0].payload
  if (events[0].type !== 'session_meta' || meta.id !== id || realpathSync(meta.cwd) !== cwd)
    throw Error('Review journal does not match this workspace')
  return events
}

function forkMode(events, child) {
  const start = events.find(({ payload: p }) =>
    p.item?.type === 'SubAgentActivity' && p.item.kind === 'started' && p.item.agent_thread_id === child)
  if (!start?.payload.item.id) return
  const call = events.find(({ payload: p }) =>
    p.type === 'function_call' && p.name === 'spawn_agent' && p.call_id === start.payload.item.id)
  return call && JSON.parse(call.payload.arguments).fork_turns
}

function childEvidence(events, parent, files) {
  const source = events[0].payload.source?.subagent?.thread_spawn
  if (source?.parent_thread_id !== parent) throw Error('Unrelated reviewer journal')
  const contexts = events.filter(e => e.type === 'turn_context')
  const items = events.filter(e => e.payload.type === 'item_completed').map(e => e.payload.item)
  const reads = items
    .filter(i => i.type === 'CommandExecution' && i.status === 'completed' && i.exit_code === 0)
    .map(i => ({
      command: i.command.join(' '),
      // cat -n and nl prefix lines with a number and a tab.
      output: (i.aggregated_output ?? '').replace(/^[ \t]*\d+\t/gm, ''),
    }))
  const final = events.findLast(e => e.payload.type === 'task_complete')
  // Save verified paths, never whole session logs or unrelated command output.
  const observed = Object.keys(files).filter(path => {
    const content = files[path].trim()
    return content && reads.some(read => read.command.includes(path) && read.output.includes(content))
  })
  return {
    observed,
    sandbox: contexts.map(e => e.payload.sandbox_policy?.type),
    delegated: items.some(i => i.type === 'SubAgentActivity' && i.kind === 'started'),
    message: final?.payload.last_agent_message,
  }
}

export function reviewEvidence(raw, cwd, files, home = codexHome()) {
  try {
    const turn = parseTurn(raw)
    const calls = turn.completed.filter(i => i.type === 'collab_tool_call' && i.tool === 'spawn_agent')
    if (calls.length !== 1 || calls[0].receiver_thread_ids?.length !== 1) return
    const [child] = calls[0].receiver_thread_ids
    const root = realpathSync(cwd)
    const parent = rollout(home, turn.thread, root)
    const events = rollout(home, child, root)
    return { child, fork: forkMode(parent, child), ...childEvidence(events, turn.thread, files) }
  } catch (error) {
    return { error: error.message }
  }
}
