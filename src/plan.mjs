#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname, resolve } from 'node:path'

const hash = value => createHash('sha256').update(value).digest('hex')
function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}
function repository() {
  const common = git('rev-parse', '--path-format=absolute', '--git-common-dir')
  const worktree = git('rev-parse', '--path-format=absolute', '--git-dir')
  let ref
  try {
    ref = git('symbolic-ref', '--short', 'HEAD')
  } catch {
    ref = git('rev-parse', 'HEAD')
  }
  let origin = ''
  if (git('remote').split('\n').includes('origin')) origin = git('remote', 'get-url', 'origin')
  const match = origin.match(
    /^(?:https?:\/\/(?:[^/]*@)?|ssh:\/\/git@|git@)github\.com[/:]([\w.-]+)\/([\w.-]+)$/i,
  )
  const project = match
    ? 'github.com/' + match[1].toLowerCase() + '/' + match[2].replace(/\.git$/i, '').toLowerCase()
    : 'local/' + hash(common)
  if (project.split('/').some(part => !part || part === '.' || part === '..'))
    throw Error('Invalid project')
  const home = resolve(process.env.SWARM_IT_HOME || join(homedir(), '.swarm-it'))
  const root = join(home, 'projects', project)
  const key = hash(JSON.stringify([worktree, ref]))
  return { project, ref, root, binding: join(root, 'state', key + '.json') }
}
function atomic(file, data) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const tmp = file + '.' + randomUUID()
  try {
    writeFileSync(tmp, data, { flag: 'wx', mode: 0o600 })
    renameSync(tmp, file)
  } finally {
    rmSync(tmp, { force: true })
  }
}
function body() {
  const text = readFileSync(0, 'utf8').trim()
  if (!text) throw Error('Supply a non-empty Markdown plan on stdin')
  return text + '\n'
}
function main() {
  const [action, id, revision, reason, ...rest] = process.argv.slice(2)
  if (
    !['start', 'resume', 'show', 'save'].includes(action) ||
    rest.length ||
    (action !== 'save' && revision !== undefined) ||
    (action === 'show' && id !== undefined) ||
    (action === 'save' && (!revision || !['decision', 'stage', 'manual'].includes(reason)))
  )
    throw Error('Usage: show | start ID | resume ID | save ID REVISION decision|stage|manual')
  const { project, ref, root, binding } = repository()
  const active = () => (existsSync(binding) ? JSON.parse(readFileSync(binding, 'utf8')).id : null)
  const task = action === 'show' ? active() : id
  if (!task) throw Error('No task selected. Use start ID or resume ID.')
  if (!/^(?:[a-z0-9]+(?:-[a-z0-9]+)*|[A-Z][A-Z0-9_]*-\d+)$/.test(task) || task.length > 120)
    throw Error('Expected a lowercase slug or Jira key')
  const dir = join(root, 'tasks', task)
  const file = join(dir, 'plan.md')
  const read = () => readFileSync(file, 'utf8')
  const lock = join(dir, '.writing')
  if (action === 'start' || action === 'save') {
    const markdown = body()
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    try {
      mkdirSync(lock)
    } catch (e) {
      if (e.code === 'EEXIST') throw Error('Plan locked by another writer: ' + lock)
      throw e
    }
    try {
      if (action === 'start') {
        if (existsSync(file)) throw Error('Task already exists. Use resume ' + task)
      } else {
        if (active() !== task) throw Error('Active task changed. Check show before saving.')
        if (hash(read()) !== revision)
          throw Error('Stale revision. Read the latest plan and reconcile changes.')
      }
      atomic(file, markdown)
    } finally {
      rmdirSync(lock)
    }
  }
  const text = read()
  if (action === 'start' || action === 'resume') atomic(binding, JSON.stringify({ id: task }))
  console.log(
    JSON.stringify(
      { project, ref, task, file, revision: hash(text), reason, markdown: text },
      null,
      2,
    ),
  )
}
try {
  main()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
