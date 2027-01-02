import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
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

test('Codex loads defaults immediately and keeps the detailed workflow in the guide', t => {
  const home = temporaryDirectory(t)
  const { target } = changeProfile(home, 'enable')
  const profile = readFileSync(target, 'utf8')
  const guide = readFileSync(join(runtime(home).dir, 'plans.md'), 'utf8')
  const shared = name =>
    readFileSync(new URL('../instructions/' + name + '.md', import.meta.url), 'utf8').trim()
  assert.ok(profile.includes(shared('global')))
  assert.ok(!profile.includes(shared('workflow')))
  const workflow = directory =>
    shared('workflow')
      .replace('{{PLAN}}', () => shellPath(join(directory, 'skills/plan/SKILL.md')))
      .replace('{{TEST}}', () => shellPath(join(directory, 'skills/test/SKILL.md')))
      .replace('{{DEBUG}}', () => shellPath(join(directory, 'skills/debug/SKILL.md')))
      .replace('{{IMPLEMENT}}', () => shellPath(join(directory, 'skills/implement/SKILL.md')))
      .replace('{{KNOWLEDGE}}', () => shellPath(join(directory, 'skills/project-knowledge/SKILL.md')))
      .replace('{{REVIEWER}}', () => shellPath(join(directory, 'agents/reviewer.md')))
      .replace('{{REVIEW}}', () => shellPath(join(directory, 'skills/review/SKILL.md')))
  assert.ok(guide.includes(workflow(runtime(home).dir)))
  assert.ok(!guide.includes(shared('global')))
  assert.ok(!guide.includes('{{CLI}}'))
  const portable = execFileSync('./swarm-it', ['guide'], { encoding: 'utf8' })
  assert.ok(portable.includes(shared('global')))
  assert.ok(portable.includes(workflow(process.cwd())))
})

test('sync pins skills and updates references without changing existing skills', t => {
  const root = temporaryDirectory(t)
  const home = join(root, "user's profile")
  const checkout = join(root, 'source')
  const original = join(home, 'skills/implement/SKILL.md')
  mkdirSync(join(home, 'skills/implement'), { recursive: true })
  writeFileSync(original, 'Existing skill')
  for (const path of ['adapters', 'src', 'instructions', 'skills', 'agents'])
    cpSync(path, join(checkout, path), { recursive: true })

  const run = action =>
    spawnSync(process.execPath, ['adapters/codex/cli.mjs', action], {
      cwd: checkout,
      env: { ...process.env, CODEX_HOME: home },
      encoding: 'utf8',
    })
  const sync = () => {
    const result = run('sync')
    assert.equal(result.status, 0, result.stderr)
    assert.equal(run('status').stdout.trim(), 'active')
  }
  sync()
  const first = runtime(home).dir
  const guide = readFileSync(join(first, 'plans.md'), 'utf8')
  const skills = ['plan', 'implement', 'test', 'debug', 'review', 'project-knowledge'].map(name => 'skills/' + name + '/SKILL.md')
  for (const path of ['agents/reviewer.md', ...skills]) {
    const command = guide.split('\n').find(line => line.startsWith('cat ') && line.includes(path))
    assert.ok(command)
    assert.equal(
      execFileSync('/bin/sh', ['-c', command], { encoding: 'utf8' }),
      readFileSync(path, 'utf8'),
    )
  }
  const ref = 'skills/plan/references/plan-template.md'
  const before = readFileSync(ref, 'utf8')
  writeFileSync(join(checkout, ref), before + '\nNew check\n')
  assert.equal(run('status').stdout.trim(), 'update available')
  sync()
  const releases = join(home, '.swarm-it/releases')
  const versions = readdirSync(releases)
  assert.equal(versions.length, 2)
  const next = versions.map(version => join(releases, version)).find(path => path !== first)
  assert.equal(readFileSync(join(first, ref), 'utf8'), before)
  assert.equal(readFileSync(join(next, ref), 'utf8'), before + '\nNew check\n')
  assert.equal(run('remove').status, 0)
  assert.equal(readFileSync(original, 'utf8'), 'Existing skill')
})
