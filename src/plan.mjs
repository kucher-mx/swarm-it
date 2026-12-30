#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { repository } from './plans/context.mjs'
import { executePlan } from './plans/store.mjs'

const arity = new Map([
  ['show', 0],
  ['start', 1],
  ['resume', 1],
  ['save', 3],
])
const reasons = ['decision', 'stage', 'manual']

function parseCommand([action, ...args]) {
  const [id, revision, reason] = args
  if (arity.get(action) !== args.length || (action === 'save' && !reasons.includes(reason))) {
    throw Error('Usage: show | start ID | resume ID | save ID REVISION decision|stage|manual')
  }
  if (action === 'show' || action === 'resume') return { action, id }
  const body = readFileSync(0, 'utf8').trim()
  if (!body) throw Error('Supply a non-empty Markdown plan on stdin')
  return { action, id, revision, reason, markdown: body + '\n' }
}

try {
  const command = parseCommand(process.argv.slice(2))
  console.log(JSON.stringify(executePlan(repository(), command), null, 2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
