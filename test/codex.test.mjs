import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { globalBlock, mergeInstructions, preview, runtime } from '../adapters/codex/codex.mjs'

import { shellPath } from '../src/runtime.mjs'
import { changeProfile, check } from '../adapters/codex/profile.mjs'

function temporaryDirectory(t) {
  const root = mkdtempSync(join(tmpdir(), 'swarm-preview-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return root
}

test('preview is read-only for empty and existing Codex homes', t => {
  const home = temporaryDirectory(t)
  const { target } = preview(home)
  assert.equal(target, join(home, 'AGENTS.md'))
  assert.deepEqual(readdirSync(home), [])
  writeFileSync(target, 'Personal settings')
  const override = join(home, 'AGENTS.override.md')
  writeFileSync(override, ' ')
  assert.equal(preview(home).target, target)
  writeFileSync(override, 'Temporary settings')
  assert.equal(preview(home).target, override)
  assert.equal(readFileSync(target, 'utf8'), 'Personal settings')
  assert.equal(readFileSync(override, 'utf8'), 'Temporary settings')
})

test('a single block preserves instructions on both sides and refreshes in place', () => {
  const block = globalBlock()
  const original = 'Personal settings\n'
  const merged = mergeInstructions(original, block) + 'More settings'
  assert.ok(merged.startsWith(original))
  assert.equal(mergeInstructions(merged, block), merged)
  const updated = block.replace('## swarm-it', '## New swarm-it')
  assert.equal(mergeInstructions(merged, updated), merged.replace(block, updated))
  assert.throws(() => mergeInstructions(block + block, block), /Ambiguous/)
  assert.throws(() => mergeInstructions('<!-- swarm-it:end -->', block), /Ambiguous/)
})

test('quoted paths survive spaces, apostrophes and shell expansion', () => {
  const path = "/demo/O'Connor and $USER"
  assert.equal(
    execFileSync('/bin/sh', ['-c', 'printf %s ' + shellPath(path)], { encoding: 'utf8' }),
    path,
  )
})

test('external CLI selects the caller repository and leaves both worktrees clean', t => {
  const home = temporaryDirectory(t)
  const env = {
    ...process.env,
    SWARM_IT_HOME: join(home, 'data'),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
  }
  changeProfile(home, 'enable')
  const command = runtime(home)
    .files['plans.md'].split('\n')
    .find(line => line.endsWith(' show'))
  const run = (cwd, args, input = '') =>
    spawnSync('/bin/sh', ['-c', command.slice(0, -4) + args], { cwd, input, env, encoding: 'utf8' })
  const projects = ['shop', 'portal'].map(name => {
    const root = join(home, name)
    execFileSync('git', ['init', '-q', '-b', 'main', root], { env })
    const cwd = join(root, 'app')
    mkdirSync(cwd)
    return cwd
  })
  const [shop, portal] = projects
  const first = JSON.parse(run(shop, 'start task-a', '# Shop').stdout)
  assert.ok(first.file.startsWith(env.SWARM_IT_HOME + '/'))
  assert.match(run(portal, 'show').stderr, /No task/)
  const second = JSON.parse(run(portal, 'start task-a', '# Portal').stdout)
  assert.notEqual(first.project, second.project)
  assert.equal(JSON.parse(run(shop, 'show').stdout).markdown, '# Shop\n')
  for (const cwd of projects)
    assert.equal(execFileSync('git', ['status', '--porcelain'], { cwd, env, encoding: 'utf8' }), '')
})

test('enable backs up existing instructions, is idempotent and restores exact bytes', t => {
  const home = temporaryDirectory(t)
  const target = join(home, 'AGENTS.md')
  const personal = 'Personal instructions without a trailing newline'
  writeFileSync(target, personal)
  assert.equal(check(home), 'inactive')
  const result = changeProfile(home, 'enable')
  assert.equal(JSON.parse(readFileSync(result.backup, 'utf8')).original, personal)
  assert.equal(check(home), 'active')
  assert.equal(changeProfile(home, 'enable').backup, undefined)
  assert.equal(readFileSync(target, 'utf8'), mergeInstructions(personal, globalBlock(home)))
  changeProfile(home, 'disable')
  assert.equal(readFileSync(target, 'utf8'), personal)
  assert.equal(check(home), 'inactive')
})

test('disable only removes the managed block and retains later edits', t => {
  const home = temporaryDirectory(t)
  const { target } = changeProfile(home, 'enable')
  writeFileSync(target, 'Before\n' + readFileSync(target, 'utf8') + 'After')
  changeProfile(home, 'disable')
  assert.equal(readFileSync(target, 'utf8'), 'Before\n\nAfter')
})

test('an absent original remains absent after disable', t => {
  const home = temporaryDirectory(t)
  changeProfile(home, 'enable')
  changeProfile(home, 'disable')
  assert.deepEqual(readdirSync(home), ['.swarm-it'])
})

test('manual changes inside the managed block block updates', t => {
  const home = temporaryDirectory(t)
  const { target } = changeProfile(home, 'enable')
  const edited = readFileSync(target, 'utf8').replace('Git projects', 'projects')
  writeFileSync(target, edited)
  assert.throws(() => changeProfile(home, 'disable'), /Managed block/)
  assert.throws(() => changeProfile(home, 'enable'), /Managed block/)
  assert.equal(readFileSync(target, 'utf8'), edited)
})

test('detect a stale runtime and shadowing override', t => {
  const home = temporaryDirectory(t)
  changeProfile(home, 'enable')
  writeFileSync(join(runtime(home).dir, 'plans.md'), 'changed')
  assert.throws(() => check(home), /Unexpected runtime/)
  writeFileSync(join(home, 'AGENTS.override.md'), 'other')
  assert.throws(() => check(home), /override hides/)
})
