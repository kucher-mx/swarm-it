import { execFileSync } from 'node:child_process'
import {
  rmSync,
  cpSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  readdirSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fullGuide, guideFiles } from '../runtime.mjs'

const repository = fileURLToPath(new URL('../../', import.meta.url))

function includeFixture(path) {
  if (['.git', '.codex', 'node_modules', '.swarm-it'].includes(basename(path))) return false
  if (lstatSync(path).isSymbolicLink()) throw Error('Only regular fixture files are supported')
  return true
}

// Pin storage outside the project even if the CLI filters inherited environment variables.
function installPlans(cwd, storage, seed) {
  writeFileSync(join(cwd, 'AGENTS.md'), fullGuide('node src/plan.mjs', '.'))
  for (const file of guideFiles) cpSync(join(repository, file), join(cwd, file))
  cpSync(join(repository, 'src/plans'), join(cwd, 'src/plans'), { recursive: true })
  const cli = readFileSync(join(repository, 'src/plan.mjs'), 'utf8')
  if (!cli.startsWith('#!')) throw Error('Cannot pin test storage')
  const pin = 'process.env.SWARM_IT_HOME = ' + JSON.stringify(storage)
  writeFileSync(join(cwd, 'src/plan.mjs'), cli.replace(/^#!.*$/m, pin))
  if (seed)
    execFileSync(process.execPath, ['src/plan.mjs', 'start', seed.id], {
      cwd,
      input: seed.markdown,
    })
}

export function withWorkspace(suite, test, run) {
  const cwd = mkdtempSync(join(tmpdir(), 'swarm-it-project-'))
  let storage
  try {
    cpSync(suite.project, cwd, { recursive: true, filter: includeFixture })
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd })
    if (suite.mode === 'plans' || suite.mode === 'reviewer') {
      // The OS temporary directory can already be writable in workspace-write.
      storage = mkdtempSync(join(homedir(), '.swarm-it-eval-'))
      installPlans(cwd, storage, suite.seeds?.[test.seed])
    }
    return run(cwd, storage)
  } finally {
    if (storage) rmSync(storage, { recursive: true, force: true })
    rmSync(cwd, { recursive: true, force: true })
  }
}

export function snapshot(cwd, storage) {
  const files = {}
  function visit(dir, prefix) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (dir === cwd && entry.name === '.git') continue
      if (dir === cwd && storage && entry.name === '.swarm-it')
        throw Error('Unexpected in-project storage')
      const key = join(prefix, entry.name)
      const file = join(dir, entry.name)
      if (entry.isDirectory()) visit(file, key)
      else if (entry.isFile()) files[key] = readFileSync(file, 'utf8')
      else throw Error('Unexpected fixture entry ' + entry.name)
    }
  }
  visit(cwd, '')
  // Preserve the replay format without placing plans in the repository.
  if (storage) visit(storage, '.swarm-it')
  return files
}
