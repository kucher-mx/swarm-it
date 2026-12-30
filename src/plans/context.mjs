import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

export const hash = value => createHash('sha256').update(value).digest('hex')
function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}

// The common Git directory identifies a local clone. Each worktree has its own git-dir.
export function repository() {
  const common = git('rev-parse', '--path-format=absolute', '--git-common-dir')
  const worktree = git('rev-parse', '--path-format=absolute', '--git-dir')
  let ref
  try {
    ref = git('symbolic-ref', '--short', 'HEAD')
  } catch {
    ref = git('rev-parse', 'HEAD')
  }

  const project = projectId(common)
  const home = resolve(process.env.SWARM_IT_HOME || join(homedir(), '.swarm-it'))
  const root = join(home, 'projects', project)
  const key = hash(JSON.stringify([worktree, ref]))
  return { project, ref, root, binding: join(root, 'state', key + '.json') }
}

function projectId(common) {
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

  return project
}
