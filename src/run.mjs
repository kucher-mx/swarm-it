#!/usr/bin/env node
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadSuite } from './eval/suite.mjs'
import { runSuite, gradeRun } from './eval/run.mjs'

const bundled = ['routing', 'plans', 'reviewer'].map(name =>
  fileURLToPath(new URL('../evals/' + name, import.meta.url)),
)

function summarize(result) {
  for (const { id, status, steps } of result.cases) {
    const details = steps.flatMap(step => step.reason ?? step.failures)
    if (steps.some(step => step.handoff === 'observed reads only'))
      details.push('Handoff text unavailable. Verified child file reads.')
    console.log(id, status, ...details)
  }
  console.log(result.summary)
  if (result.summary.UNKNOWN) return 2
  return result.summary.FAIL ? 1 : 0
}

async function main(args) {
  if (args[0] === '--replay') {
    if (args.length !== 2 || args[1].startsWith('--'))
      throw Error('Usage: npm run eval -- --replay RUN_DIR')
    return summarize(gradeRun(resolve(args[1])))
  }

  const keep = args[0] === '--keep'
  const [folder, ...ids] = keep ? args.slice(1) : args
  if (folder?.startsWith('-'))
    throw Error('Usage: npm run eval -- [--keep] [SUITE_DIR [CASE_ID ...]]')
  const suites = (folder ? [folder] : bundled).map(path => loadSuite(path, ids))
  const { clientVersion, runTurn } = await import('../adapters/codex/eval.mjs')
  const version = clientVersion()
  let status = 0
  for (const suite of suites) {
    console.log('Suite:', suite.mode)
    const result = runSuite(suite, { version, runTurn, keep })
    status = Math.max(status, summarize(result))
  }
  return status
}

try {
  process.exitCode = await main(process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
}
