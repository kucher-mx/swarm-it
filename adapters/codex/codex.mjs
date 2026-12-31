import { lstatSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { personalDefaults, release, shellPath } from '../../src/runtime.mjs'

const begin = '<!-- swarm-it:begin -->'
const end = '<!-- swarm-it:end -->'

export const codexHome = () => resolve(process.env.CODEX_HOME || join(homedir(), '.codex'))

export function readProfileFile(path) {
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (!stat) return null
  if (!stat.isFile() || stat.nlink !== 1) throw Error('Expected a regular unlinked file: ' + path)
  return readFileSync(path, 'utf8')
}

// An override may hide a previous installation. Never silently create two blocks.
export function instructionFile(home) {
  const override = join(home, 'AGENTS.override.md')
  const standard = join(home, 'AGENTS.md')
  if (!readProfileFile(override)?.trim()) return standard
  if (readProfileFile(standard)?.includes(begin))
    throw Error('An override hides the existing swarm-it block.')
  return override
}

export function runtime(home) {
  return release(join(home, '.swarm-it', 'releases'))
}

export function globalBlock(home = codexHome()) {
  const guide = shellPath(join(runtime(home).dir, 'plans.md'))
  const rules = readFileSync(new URL('./global.md', import.meta.url), 'utf8')
    .replace('{{GUIDE}}', () => guide)
    .trim()
  return [begin, personalDefaults, '', rules, end].join('\n')
}

export function managedBlock(text) {
  const start = text.indexOf(begin)
  const finish = text.indexOf(end)
  if (start === -1 && finish === -1) return null
  if (
    start < 0 ||
    finish < start ||
    start !== text.lastIndexOf(begin) ||
    finish !== text.lastIndexOf(end)
  ) {
    throw Error('Ambiguous swarm-it markers. Review the file manually.')
  }
  return text.slice(start, finish + end.length)
}

export function mergeInstructions(original, block) {
  const current = managedBlock(original)
  if (current) return original.replace(current, () => block)
  return (original ? original + '\n\n' : '') + block + '\n'
}

export function preview(home = codexHome()) {
  const target = instructionFile(home)
  const original = readProfileFile(target) ?? ''
  const block = globalBlock(home)
  const proposed = mergeInstructions(original, block)
  const change = managedBlock(original) ? 'replace block' : 'append block'
  const action = proposed === original ? 'unchanged' : change
  return { target, action, bytes: Buffer.byteLength(proposed), block }
}
