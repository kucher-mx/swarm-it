// Validate the event envelope separately from the behavior under test.
export function parseTurn(raw, previous) {
  const events = raw
    .trim()
    .split(/\r?\n/)
    .map(line => JSON.parse(line))
  const [start, turn] = events
  const thread = start?.thread_id
  if (
    start?.type !== 'thread.started' ||
    !/^[a-f0-9-]{36}$/.test(thread) ||
    (previous && previous !== thread)
  )
    throw Error('Session mismatch')
  if (turn?.type !== 'turn.started' || events.at(-1)?.type !== 'turn.completed')
    throw Error('Incomplete turn')

  const pending = new Set()
  const completed = []
  for (const { type, item } of events.slice(2, -1)) {
    if (!item || !['item.started', 'item.completed', 'item.updated'].includes(type))
      throw Error('Unexpected event: ' + type)
    if (type === 'item.started') pending.add(item.id)
    if (type === 'item.completed') {
      pending.delete(item.id)
      completed.push(item)
    }
  }
  const final = completed.findLast(
    item => item.type === 'agent_message' && item.phase !== 'commentary',
  )
  if (pending.size || !final?.text) throw Error('Incomplete turn')
  const commands = completed.filter(item => item.type === 'command_execution')
  return { thread, commands, completed, answer: final.text, usage: events.at(-1).usage }
}
