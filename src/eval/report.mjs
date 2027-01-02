import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseTurn } from './trace.mjs'
import { checkRouting } from './routing.mjs'
import { checkPlans } from './plans.mjs'
import { checkReviewer } from './reviewer.mjs'

const graders = { routing: checkRouting, plans: checkPlans, reviewer: checkReviewer }

export function evaluate(raw, evidence, previous) {
  try {
    if (evidence.error) throw Error(evidence.error)
    const { mode, expected, fresh } = evidence
    const turn = parseTurn(raw, fresh ? undefined : previous)
    if (fresh && turn.thread === previous) throw Error('Expected an independent session')
    const checks = graders[mode](turn, evidence)
    return {
      thread: turn.thread,
      usage: turn.usage,
      expected,
      ...checks,
      status: checks.failures.length ? 'FAIL' : 'PASS',
    }
  } catch (error) {
    return { status: 'UNKNOWN', reason: error.message }
  }
}

function caseStatus(steps) {
  if (steps.some(step => step.status === 'UNKNOWN')) return 'UNKNOWN'
  if (steps.some(step => step.status === 'FAIL')) return 'FAIL'
  return 'PASS'
}

function assessCase(dir, { id, steps }) {
  const results = []
  for (let i = 0; i < steps; i++) {
    const prefix = join(dir, id, String(i + 1))
    try {
      const evidence = JSON.parse(readFileSync(prefix + '.json', 'utf8'))
      const raw = readFileSync(prefix + '.jsonl', 'utf8')
      const step = evaluate(raw, evidence, results.at(-1)?.thread)
      if (step.reviewer && results.some(previous => previous.reviewer === step.reviewer)) {
        step.failures.push('Reviewer thread reused')
        step.status = 'FAIL'
      }
      results.push(step)
      if (step.status === 'UNKNOWN') break
    } catch (error) {
      results.push({ status: 'UNKNOWN', reason: error.message })
      break
    }
  }
  return { id, status: caseStatus(results), steps: results }
}

export function report(dir, manifest) {
  const cases = manifest.cases.map(test => assessCase(dir, test))
  const summary = Object.fromEntries(
    ['PASS', 'FAIL', 'UNKNOWN'].map(status => [
      status,
      cases.filter(c => c.status === status).length,
    ]),
  )
  return { version: manifest.version, cases, summary }
}
