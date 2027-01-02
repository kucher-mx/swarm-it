import { readFileSync, lstatSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { hash } from './plans/context.mjs'

const root = new URL('../', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')

// Quote paths for the shell command embedded in a Markdown fence.
export function shellPath(path) {
  if (/[\r\n`]/.test(path)) throw Error('Unsupported path in Markdown command')
  return "'" + path.replaceAll("'", "'\\''") + "'"
}

export const personalDefaults = read('instructions/global.md').trim()
const template = read('instructions/workflow.md').trim() + '\n\n' + read('instructions/checkpoints.md')

// Copy only the role, skills and references used by the guide.
export const guideFiles = [
  'agents/reviewer.md',
  'skills/plan/SKILL.md',
  'skills/plan/references/plan-template.md',
  'skills/implement/SKILL.md',
  'skills/test/SKILL.md',
  'skills/debug/SKILL.md',
  'skills/project-knowledge/SKILL.md',
  'skills/review/SKILL.md',
  'skills/review/references/engineering-passes.md',
  'skills/review/references/solid-composition.md',
  'skills/review/references/unidirectional-data-flow.md',
]

function workflowGuide(cli, directory) {
  return template.replace(/{{([A-Z_]+)}}/g, (_, key) => {
    if (key === 'CLI') return cli
    const skill = key === 'KNOWLEDGE' ? 'project-knowledge' : key.toLowerCase()
    const file = key === 'REVIEWER' ? 'agents/reviewer.md' : 'skills/' + skill + '/SKILL.md'
    if (!guideFiles.includes(file)) throw Error('Unknown file in workflow: ' + key)
    return shellPath(join(directory, file))
  })
}

// Clients without a profile loader need the defaults in the same document.
export function fullGuide(cli, directory = fileURLToPath(root)) {
  return personalDefaults + '\n\n' + workflowGuide(cli, directory)
}

export function release(directory) {
  const modules = readdirSync(new URL('src/plans/', root))
    .filter(name => name.endsWith('.mjs'))
    .sort()
    .map(name => 'src/plans/' + name)
  const sources = ['src/plan.mjs', ...modules, ...guideFiles]
  const files = Object.fromEntries(sources.map(path => [path, read(path)]))
  const version = hash(JSON.stringify([files, template, process.execPath])).slice(0, 16)
  const dir = join(directory, version)
  const cli = [process.execPath, join(dir, 'src/plan.mjs')].map(shellPath).join(' ')
  files['plans.md'] = workflowGuide(cli, dir)
  return { dir, files }
}

export function verifyRuntime({ dir, files }) {
  for (const [name, expected] of Object.entries(files)) {
    const path = join(dir, name)
    if (!lstatSync(path).isFile() || readFileSync(path, 'utf8') !== expected)
      throw Error('Unexpected runtime file: ' + path)
  }
}

export function publishRuntime(release) {
  const { dir, files } = release
  for (const [name, content] of Object.entries(files)) {
    const path = join(dir, name)
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
    try {
      writeFileSync(path, content, { flag: 'wx', mode: 0o600 })
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
  }
  verifyRuntime(release)
}
