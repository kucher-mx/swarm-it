import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const cli = fileURLToPath(new URL('../swarm-it', import.meta.url))

function sandbox(t) {
  const root = mkdtempSync(join(tmpdir(), 'swarm-cli-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const cwd = join(root, 'my project')
  const home = join(root, 'profile')
  const storage = join(root, 'plans')
  const env = { ...process.env, CODEX_HOME: home, SWARM_IT_HOME: storage }
  execFileSync('git', ['init', '-q', '-b', 'main', cwd])
  function run(args, input = '', status = 0) {
    const result = spawnSync(cli, args.split(' '), { cwd, env, input, encoding: 'utf8' })
    assert.equal(result.status, status, result.stderr)
    return result.stdout
  }
  return { run, home, storage, cwd }
}

test('help, guide and empty list work without a client or writes', t => {
  const { run, home, storage } = sandbox(t)
  assert.match(run('help'), /plan list/)
  assert.ok(run('guide').includes("'" + cli + "' plan show"))
  assert.deepEqual(JSON.parse(run('plan list')).tasks, [])
  run('codex unknown', '', 2)
  run('guide extra', '', 2)
  assert.ok(!existsSync(home) && !existsSync(storage))
})

test('public commands share the caller’s project and list never switches tasks', t => {
  const { run, cwd } = sandbox(t)
  const first = JSON.parse(run('plan start demo', '# First'))
  run('plan start SHOP-42', '# Second')
  const list = JSON.parse(run('plan list'))
  assert.equal(list.active, 'SHOP-42')
  assert.deepEqual(list.tasks, ['SHOP-42', 'demo'])
  assert.equal(JSON.parse(run('plan show')).task, list.active)
  run('plan resume demo')
  run('plan save demo ' + first.revision + ' manual', '# Updated')
  assert.equal(JSON.parse(run('plan show')).markdown, '# Updated\n')
  assert.equal(execFileSync('git', ['status', '--porcelain'], { cwd, encoding: 'utf8' }), '')
})

test('profile sync and removal leave shared plans intact', t => {
  const { run, home } = sandbox(t)
  run('plan start demo', '# Shared')
  assert.match(run('codex preview'), /append block/)
  assert.equal(existsSync(home), false)
  run('codex sync')
  const target = join(home, 'AGENTS.md')
  const installed = readFileSync(target, 'utf8')
  writeFileSync(target, 'Personal\n' + installed)
  run('codex sync')
  assert.equal(run('codex status').trim(), 'active')
  assert.equal(readFileSync(target, 'utf8'), 'Personal\n' + installed)
  run('codex remove')
  assert.equal(run('codex status', '', 1).trim(), 'inactive')
  assert.equal(readFileSync(target, 'utf8').trim(), 'Personal')
  assert.equal(JSON.parse(run('plan show')).markdown, '# Shared\n')
})
