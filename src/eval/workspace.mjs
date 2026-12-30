import { execFileSync } from 'node:child_process'
import { cpSync, lstatSync, mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, basename, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const repository = fileURLToPath(new URL('../../', import.meta.url))

function includeFixture(path) {
  if (['.git', '.codex', 'node_modules', '.swarm-it'].includes(basename(path))) return false
  if (lstatSync(path).isSymbolicLink()) throw Error('Only regular fixture files are supported')
  return true
}

// Pin storage inside the copy even if the CLI filters inherited environment variables.
function installPlans(cwd, seed) {
  cpSync(join(repository, 'AGENTS.md'), join(cwd, 'AGENTS.md'))
  cpSync(join(repository, 'src/plans'), join(cwd, 'src/plans'), { recursive: true })
  const cli = readFileSync(join(repository, 'src/plan.mjs'), 'utf8')
  if (!cli.startsWith('#!')) throw Error('Cannot pin test storage')
  const pin = 'process.env.SWARM_IT_HOME = ' + JSON.stringify(join(cwd, '.swarm-it'))
  writeFileSync(join(cwd, 'src/plan.mjs'), cli.replace(/^#!.*$/m, pin))
  if (seed)
    execFileSync(process.execPath, ['src/plan.mjs', 'start', seed.id], {
      cwd,
      input: seed.markdown,
    })
}

export function workspace(suite, test) {
  const cwd = mkdtempSync(join(tmpdir(), 'swarm-it-project-'))
  cpSync(suite.project, cwd, { recursive: true, filter: includeFixture })
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd })
  if (suite.mode === 'plans') installPlans(cwd, suite.seeds?.[test.seed])
  return cwd
}

export function snapshot(cwd) {
  const files = {}
  function visit(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.git') continue
      const file = join(dir, entry.name)
      if (entry.isDirectory()) visit(file)
      else if (entry.isFile()) files[relative(cwd, file)] = readFileSync(file, 'utf8')
      else throw Error('Unexpected fixture entry ' + entry.name)
    }
  }
  visit(cwd)
  return files
}
