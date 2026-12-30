import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'swarm-plan-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const env = {
    ...process.env,
    SWARM_IT_HOME: join(root, 'data'),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
  }
  const repo = join(root, 'repo')
  const other = join(root, 'other')

  const git = (...args) => execFileSync('git', args, { env, stdio: 'pipe' })
  git('init', '-b', 'main', repo)
  git(
    '-C',
    repo,
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.org',
    'commit',
    '--allow-empty',
    '-m',
    'init',
  )
  git('-C', repo, 'worktree', 'add', '-b', 'second', other)

  function call(cwd, args, input = '', fail = false) {
    const r = spawnSync(
      process.execPath,
      [fileURLToPath(new URL('../src/plan.mjs', import.meta.url)), ...args.split(' ')],
      { cwd, env, input, encoding: 'utf8' },
    )
    assert.equal(r.status, fail ? 1 : 0, r.stderr)
    return fail ? r.stderr : JSON.parse(r.stdout)
  }
  return { call, repo, other, git }
}

test('independent worktrees, explicit resume and stale writer protection', t => {
  const { repo, other, call } = fixture(t)
  const initial = call(repo, 'start refactor-card', '# A')
  call(other, 'start MEG-123', '# B')
  assert.equal(call(repo, 'show').task, 'refactor-card')
  assert.equal(call(other, 'show').task, 'MEG-123')
  assert.equal(call(other, 'resume refactor-card').file, initial.file)
  const decision = call(other, 'save refactor-card ' + initial.revision + ' decision', '# Shared')
  assert.match(
    call(repo, 'save refactor-card ' + initial.revision + ' stage', '# old', true),
    /Stale/,
  )
  assert.equal(call(repo, 'show').revision, decision.revision)
  const stage = call(repo, 'save refactor-card ' + decision.revision + ' stage', '# Done')
  call(repo, 'save refactor-card ' + stage.revision + ' manual', '# Checkpoint')
  assert.equal(call(other, 'show').markdown, '# Checkpoint\n')
})

test('switching branches isolates selection, invalid saves preserve the original', t => {
  const { repo, call, git } = fixture(t)
  const initial = call(repo, 'start task-a', '# A')
  git('-C', repo, 'switch', '-c', 'another')
  assert.match(call(repo, 'show', '', true), /No task/)
  git('-C', repo, 'switch', 'main')
  call(repo, 'start task-a', '# duplicate', true)
  call(repo, 'start ../bad', '# bad', true)
  call(repo, 'save task-a ' + initial.revision + ' manual', '', true)
  call(repo, 'start task-b', '# B')
  assert.match(
    call(repo, 'save task-a ' + initial.revision + ' manual', '# Wrong', true),
    /Active task/,
  )
  assert.equal(call(repo, 'resume task-a').markdown, '# A\n')
})

test('GitHub SSH and HTTPS resolve to the same project', t => {
  const { repo, call, git } = fixture(t)
  git('-C', repo, 'remote', 'add', 'origin', 'git@github.com:Example/Team.git')
  const initial = call(repo, 'start task', '# A')
  assert.equal(initial.project, 'github.com/example/team')
  git('-C', repo, 'remote', 'set-url', 'origin', 'https://github.com/example/team')
  assert.equal(call(repo, 'show').file, initial.file)
})
