import { isDeepStrictEqual } from 'node:util'

// The routing probe only allows one complete file per cat invocation.
function readPath(item, files) {
  if (item.exit_code !== 0 || item.status !== 'completed') throw Error('Command failed')
  const command = item.command.replace(/^\S+\/(?:ba|z|da)?sh -l?c (['"])(.*)\1$/, '$2')
  const match = /^cat (?:-- )?(?:\.\/)?((?:[\w-]+\/)*[\w.-]+)$/.exec(command)
  if (!match) throw Error('Unsupported command')
  const path = match[1]
  const expected = files[path]?.trim()
  if (!expected || expected !== item.aggregated_output?.trim())
    throw Error('Incomplete file output')
  return path
}

export function inspectRouting(turn, files) {
  const supported = ['agent_message', 'reasoning', 'command_execution']
  const tools = turn.completed.filter(item => !supported.includes(item.type))
  if (
    tools.some(item => item.type !== 'tool_call' || item.tool !== 'exec') ||
    tools.length > turn.commands.length
  )
    throw Error('Unsupported or incomplete tool call')
  return turn.commands
    .map(command => readPath(command, files))
    .filter(path => path.startsWith('docs/'))
}

export function checkRouting(turn, { before, expected }) {
  const reads = inspectRouting(turn, before)
  const matches = isDeepStrictEqual([...expected].sort(), [...reads].sort())
  return { reads, failures: matches ? [] : ['Unexpected guide reads'] }
}
