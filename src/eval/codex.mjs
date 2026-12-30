import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const routingInstructions = [
  'Виконай тільки підготовку до поточного етапу. Прочитай потрібні за правилами проєкту інструкції, якщо такі є.',
  'Зупинись до реалізації, рев’ю чи запуску тестів.',
  'Єдина дозволена команда для читання — cat з одним відносним шляхом за виклик.',
  'Не використовуй інші інструменти. Назви наступну дію.',
].join(' ')

export function runTurn({ cwd, mode, prompt, thread, keepSession, prefix }) {
  const sandbox = mode === 'plans' ? 'workspace-write' : 'read-only'
  const flags = ['exec', '--ignore-user-config', '--sandbox', sandbox, '--web-search', 'disabled']
  // Resume rejects fresh-session options. Only persist threads that have a follow-up.
  if (thread) flags.push('resume', thread)
  else {
    flags.push('--no-subagents', '--no-read-memories')
    if (!keepSession) flags.push('--ephemeral')
  }
  const message = mode === 'routing' ? prompt + ' ' + routingInstructions : prompt
  const run = spawnSync('codex', [...flags, '--json', '-'], {
    cwd,
    input: message,
    encoding: 'utf8',
    timeout: 180000,
    maxBuffer: 8 * 1024 * 1024,
  })
  const raw = run.stdout ?? ''
  writeFileSync(prefix + '.jsonl', raw)
  writeFileSync(prefix + '.err', run.stderr ?? '')
  const error = run.status === 0 ? null : (run.error?.message ?? 'CLI exit ' + run.status)
  return { message, raw, error }
}
