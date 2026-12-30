#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { loadSuite } from './eval/suite.mjs'
import { collect, writeJson } from './eval/collect.mjs'
import { report } from './eval/report.mjs'

function record(folder, ids) {
  const suite = loadSuite(folder, ids)
  const dir = mkdtempSync(join(tmpdir(), 'swarm-it-run-'))
  const version = execFileSync('codex', ['--version'], { encoding: 'utf8' }).trim()
  const cases = suite.cases.map(({ id, steps }) => ({ id, steps: steps.length }))
  writeJson(join(dir, 'manifest.json'), { version, cases })
  console.log('Report and traces:', dir)
  for (const test of suite.cases) collect(suite, test, dir)
  return dir
}

function summarize(dir) {
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
  const result = report(dir, manifest)
  writeJson(join(dir, 'report.json'), result)
  for (const { id, status, steps } of result.cases) {
    const details = steps.flatMap(step => step.reason ?? step.failures)
    console.log(id, status, ...details)
  }
  console.log(result.summary)
  if (result.summary.UNKNOWN) return 2
  return result.summary.FAIL ? 1 : 0
}

try {
  const [folder, ...args] = process.argv.slice(2)
  const dir = folder === '--replay' ? resolve(args[0]) : record(folder, args)
  process.exitCode = summarize(dir)
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
}
