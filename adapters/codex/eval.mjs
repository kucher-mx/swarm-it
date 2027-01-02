import { reviewEvidence } from './review-evidence.mjs'
import { codexBinary } from './binary.mjs'
import { execFileSync, spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

// --ignore-user-config still loads personal AGENTS.md in Desktop.
const fixtureScope = [
  'This is a test project. Follow only the local project rules for this run.',
  'Do not read or run the global swarm-it installation. Use only the tools in this project.',
].join(' ')

const routingInstructions = [
  'Prepare for the current step only. Read any guides the project rules require.',
  'Stop before implementation, review or testing.',
  'Use only cat with one relative path per call. Do not use other tools.',
  'State the next action.',
].join(' ')

export function clientVersion() {
  return execFileSync(codexBinary(), ['--version'], { encoding: 'utf8' }).trim()
}

export function runTurn({ cwd, storage, mode, prompt, thread, keepSession, prefix, before, implementation }) {
  const sandbox = mode === 'plans' || implementation ? 'workspace-write' : 'read-only'
  const flags = ['exec', '--ignore-user-config', '--sandbox', sandbox, '--web-search', 'disabled']
  if (sandbox === 'workspace-write') flags.push('--add-dir', storage)
  // Resume rejects fresh-session options. Reviews also need journals for child evidence.
  if (thread) flags.push('resume', thread)
  else {
    flags.push(mode === 'reviewer' ? '--subagents' : '--no-subagents', '--no-read-memories')
    if (!keepSession && mode !== 'reviewer') flags.push('--ephemeral')
  }
  const task = mode === 'routing' ? prompt + ' ' + routingInstructions : prompt
  const message = fixtureScope + '\n' + task
  const run = spawnSync(codexBinary(), [...flags, '--json', '-'], {
    cwd,
    // Keep inherited storage aligned with the fixture even for an external plan command.
    env: storage ? { ...process.env, SWARM_IT_HOME: storage } : process.env,
    input: message,
    encoding: 'utf8',
    timeout: 180000,
    maxBuffer: 8 * 1024 * 1024,
  })
  const raw = run.stdout ?? ''
  writeFileSync(prefix + '.jsonl', raw)
  writeFileSync(prefix + '.err', run.stderr ?? '')
  const error = run.status === 0 ? null : (run.error?.message ?? 'CLI exit ' + run.status)
  const review = mode === 'reviewer' && !error ? reviewEvidence(raw, cwd, before) : undefined
  return { message, raw, error, review }
}
