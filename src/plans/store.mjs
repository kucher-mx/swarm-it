import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { hash } from './context.mjs'
import { replaceFile, withLock } from './files.mjs'

function activeTask(binding) {
  return existsSync(binding) ? JSON.parse(readFileSync(binding, 'utf8')).id : null
}

export function validId(id) {
  return (
    typeof id === 'string' &&
    id.length <= 120 &&
    /^(?:[a-z0-9]+(?:-[a-z0-9]+)*|[A-Z][A-Z0-9_]*-\d+)$/.test(id)
  )
}

function listTasks(root) {
  const tasks = join(root, 'tasks')
  if (!existsSync(tasks)) return []
  return readdirSync(tasks, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && validId(entry.name))
    .map(entry => entry.name)
    .filter(id => existsSync(join(tasks, id, 'plan.md')))
    .sort()
}

function writePlan(file, command, selected) {
  if (command.action === 'start') {
    if (existsSync(file)) throw Error('Task already exists. Use resume ' + command.id)
  } else {
    if (selected !== command.id) throw Error('Active task changed. Check show before saving.')
    if (hash(readFileSync(file, 'utf8')) !== command.revision)
      throw Error('Stale revision. Read the latest plan and reconcile changes.')
  }
  replaceFile(file, command.markdown)
}

export function executePlan({ project, ref, root, binding }, command) {
  const { action, reason } = command
  if (action === 'list')
    return { project, ref, active: activeTask(binding), tasks: listTasks(root) }
  const task = action === 'show' ? activeTask(binding) : command.id
  if (!task) throw Error('No task selected. Use start ID or resume ID.')
  if (!validId(task)) throw Error('Expected a lowercase slug or Jira key')
  const file = join(root, 'tasks', task, 'plan.md')

  function snapshot() {
    const markdown = readFileSync(file, 'utf8')
    return { project, ref, task, file, revision: hash(markdown), reason, markdown }
  }

  if (action === 'show') return snapshot()
  // Serialize selection changes per worktree and edits across worktrees.
  return withLock(binding + '.lock', () => {
    if (action === 'resume') {
      const plan = snapshot()
      replaceFile(binding, JSON.stringify({ id: task }))
      return plan
    }
    return withLock(join(root, 'tasks', task, '.writing'), () => {
      writePlan(file, command, activeTask(binding))
      if (action === 'start') replaceFile(binding, JSON.stringify({ id: task }))
      return snapshot()
    })
  })
}
