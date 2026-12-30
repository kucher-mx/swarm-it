import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export function inspect(raw, cwd, previous) {
  const reads = [],
    commands = [],
    pending = new Set()
  let wrappers = 0,
    thread,
    started = false,
    done = false,
    usage,
    final = false
  const unknown = reason => ({ thread, reads, commands, reason, usage })
  for (const line of raw.trim().split(/\r?\n/)) {
    let event
    try {
      event = JSON.parse(line)
    } catch {
      return unknown('Invalid JSONL')
    }
    const { type, item } = event
    if (done) return unknown('Unexpected trailing event')
    if (type === 'thread.started') {
      if (
        thread ||
        !/^[a-f0-9-]{36}$/.test(event.thread_id) ||
        (previous && previous !== event.thread_id)
      )
        return unknown('Session mismatch')
      thread = event.thread_id
    } else if (type === 'turn.started') {
      if (!thread || started) return unknown('Invalid turn')
      started = true
    } else if (type === 'turn.completed') {
      done = true
      usage = event.usage
    } else if (['item.started', 'item.completed', 'item.updated'].includes(type) && item) {
      if (!started) return unknown('Missing turn start')
      if (item.type === 'agent_message') {
        if (type === 'item.completed' && item.phase !== 'commentary') final = true
        continue
      }
      if (item.type === 'reasoning') continue
      if (item.type === 'tool_call' && item.tool === 'exec') {
        if (type === 'item.completed') wrappers++
        continue
      }
      if (item.type !== 'command_execution') return unknown('Unsupported tool: ' + item.type)
      if (type === 'item.started') pending.add(item.id)
      if (type !== 'item.completed') continue
      pending.delete(item.id)
      commands.push(item.command)
      if (item.exit_code !== 0 || item.status !== 'completed') return unknown('Command failed')
      const cmd = item.command.replace(/^\S+\/(?:ba|z|da)?sh -lc (['"])(.*)\1$/, '$2')
      const match = /^cat (?:-- )?(?:\.\/)?((?:[\w-]+\/)*[\w.-]+)$/.exec(cmd)
      if (!match || ['.', '..'].includes(match[1])) return unknown('Unsupported command')
      const file = match[1]
      try {
        const data = readFileSync(join(cwd, file), 'utf8').trim()
        if (!data || data !== item.aggregated_output.trim())
          return unknown('Incomplete file output')
      } catch {
        return unknown('Cannot verify output')
      }
      if (file.startsWith('docs/')) reads.push(file)
    } else return unknown('Unexpected event: ' + type)
  }
  if (!started || !done || !final || pending.size || wrappers > commands.length)
    return unknown('Incomplete turn')
  return { thread, reads, commands, usage }
}

export function grade(result, expected) {
  if (result.reason) return 'UNKNOWN'
  return JSON.stringify([...expected].sort()) === JSON.stringify([...result.reads].sort())
    ? 'PASS'
    : 'FAIL'
}
