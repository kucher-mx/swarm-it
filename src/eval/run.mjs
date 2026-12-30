import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { collect, writeJson } from './collect.mjs'
import { report } from './report.mjs'

export function gradeRun(dir) {
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
  const result = report(dir, manifest)
  writeJson(join(dir, 'report.json'), result)
  return result
}

// Only a live run owns its temporary folder. Replay never deletes its input.
export function runSuite(suite, { version, runTurn, keep = false }) {
  const dir = mkdtempSync(join(tmpdir(), 'swarm-it-run-'))
  try {
    if (keep) console.log('Report and traces:', dir)
    const cases = suite.cases.map(({ id, steps }) => ({ id, steps: steps.length }))
    writeJson(join(dir, 'manifest.json'), { version, cases })
    for (const test of suite.cases) collect(suite, test, dir, runTurn)
    return gradeRun(dir)
  } finally {
    if (!keep) rmSync(dir, { recursive: true, force: true })
  }
}
