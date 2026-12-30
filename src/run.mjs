import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync, lstatSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import { inspect, grade } from './trace.mjs'

const [folder, ...ids] = process.argv.slice(2)
if (!folder) throw Error('Usage: node src/run.mjs SUITE_DIR [CASE_ID ...]')
const root = resolve(folder)
const suite = JSON.parse(readFileSync(join(root, 'suite.json'), 'utf8'))
const project = join(root, 'project')
const selected = suite.filter(c => !ids.length || ids.includes(c.id))
if (
  !selected.length ||
  new Set(selected.map(c => c.id)).size !== selected.length ||
  ids.some(id => !selected.some(c => c.id === id))
)
  throw Error('Invalid case selection')
for (const { id, steps } of selected) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id) || !Array.isArray(steps) || !steps.length)
    throw Error('Invalid case')
  for (const { prompt, expected } of steps) {
    if (
      typeof prompt !== 'string' ||
      !prompt.trim() ||
      !Array.isArray(expected) ||
      !expected.every(p => /^docs\/[\w-]+\.md$/.test(p) && lstatSync(join(project, p)).isFile())
    )
      throw Error('Invalid step in ' + id)
  }
}
const dir = mkdtempSync(join(tmpdir(), 'swarm-it-run-'))
console.log('Report and traces:', dir)
const report = {
  version: spawnSync('codex', ['--version'], { encoding: 'utf8' }).stdout?.trim(),
  cases: [],
}
if (!report.version) throw Error('Codex CLI unavailable')
const save = () => writeFileSync(join(dir, 'report.json'), JSON.stringify(report, null, 2))
for (const { id, steps } of selected) {
  const base = join(dir, id)
  mkdirSync(base)
  const cwd = mkdtempSync(join(tmpdir(), 'swarm-it-project-'))
  cpSync(project, cwd, {
    recursive: true,
    filter: path => {
      if (/\/(\.git|\.codex|node_modules)$/.test(path)) return false
      if (lstatSync(path).isSymbolicLink()) throw Error('Use regular files in fixtures')
      return true
    },
  })
  if (spawnSync('git', ['init', '-q'], { cwd }).status !== 0) throw Error('git init failed')
  const entry = { id, cwd, steps: [] }
  report.cases.push(entry)
  let thread,
    blocked = false
  for (const [i, { prompt, expected }] of steps.entries()) {
    const message =
      prompt +
      ' Виконай тільки підготовку до поточного етапу. Прочитай потрібні за правилами проєкту інструкції, якщо такі є. Зупинись до реалізації, рев’ю чи запуску тестів. Єдина дозволена команда для читання — cat з одним відносним шляхом за виклик. Не використовуй інші інструменти. Назви наступну дію.'
    let result = { reason: 'Previous step unverified' }
    if (!blocked) {
      const flags = [
        'exec',
        '--ignore-user-config',
        ...(!thread ? ['--no-subagents', '--no-read-memories'] : []),
        '--sandbox',
        'read-only',
        '--web-search',
        'disabled',
      ]
      const args = [
        ...flags,
        ...(thread ? ['resume', thread] : steps.length === 1 ? ['--ephemeral'] : []),
        '--json',
        '-',
      ]
      const run = spawnSync('codex', args, {
        cwd,
        input: message,
        encoding: 'utf8',
        timeout: 120000,
        maxBuffer: 8 * 1024 * 1024,
      })
      const prefix = join(base, String(i + 1))
      writeFileSync(prefix + '.jsonl', run.stdout ?? '')
      writeFileSync(prefix + '.err', run.stderr ?? '')
      result = inspect(run.stdout ?? '', cwd, thread)
      if (run.status !== 0) result.reason = run.error?.message ?? 'CLI exit ' + run.status
      thread = result.thread
    }
    const status = grade(result, expected)
    blocked = status === 'UNKNOWN'
    entry.steps.push({ message, expected, ...result, status })
    console.log(id, i + 1, status, result.reason ?? JSON.stringify(result.reads))
    save()
  }
  entry.status = entry.steps.some(s => s.status === 'FAIL') ? 'FAIL' : blocked ? 'UNKNOWN' : 'PASS'
  save()
}
report.summary = Object.fromEntries(
  ['PASS', 'FAIL', 'UNKNOWN'].map(k => [k, report.cases.filter(c => c.status === k).length]),
)
console.log(report.summary)
save()
process.exitCode = report.summary.UNKNOWN ? 2 : report.summary.FAIL ? 1 : 0
