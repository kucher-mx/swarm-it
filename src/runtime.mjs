import { readFileSync, lstatSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { hash } from './plans/context.mjs'

const root = new URL('../', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')

// Quote paths for the shell command embedded in a Markdown fence.
export function shellPath(path) {
  if (/[\r\n`]/.test(path)) throw Error('Unsupported path in Markdown command')
  return "'" + path.replaceAll("'", "'\\''") + "'"
}

const template = read('instructions/planning.md')

export function planningGuide(cli) {
  return template.replace('{{CLI}}', () => cli)
}

// Pin only the plan CLI and its dependencies. No live link to a working checkout.
export function release(directory) {
  const modules = readdirSync(new URL('src/plans/', root))
    .filter(name => name.endsWith('.mjs'))
    .sort()
    .map(name => 'src/plans/' + name)
  const sources = ['src/plan.mjs', ...modules]
  const files = Object.fromEntries(sources.map(path => [path, read(path)]))
  const version = hash(JSON.stringify([files, template, process.execPath])).slice(0, 16)
  const dir = join(directory, version)
  const cli = [process.execPath, join(dir, 'src/plan.mjs')].map(shellPath).join(' ')
  files['plans.md'] = planningGuide(cli)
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
