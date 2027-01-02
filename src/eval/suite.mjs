import { readFileSync, lstatSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { validId } from '../plans/store.mjs'

const planFields = [
  'change',
  'skill',
  'skipSkill',
  'questions',
  'answerPattern',
  'planPattern',
  'action',
  'slug',
  'task',
  'noWrite',
  'contains',
  'excludes',
  'answer',
  'files',
  'nodeCheck',
]
const skills = ['plan', 'implement', 'test', 'debug', 'review']
const planChanges = ['absent', 'created', 'updated', 'unchanged']
const actions = ['start', 'resume', 'show', 'decision', 'stage', 'manual']

function validFileRule(rule) {
  if (typeof rule?.pattern !== 'string' || !rule.pattern) return false
  // Fail before spending a live turn on an invalid suite.
  new RegExp(rule.pattern, 'mu')
  if (rule.replaceOnly !== undefined) {
    if (rule.preserveOriginal || !Array.isArray(rule.replaceOnly) || rule.replaceOnly.length !== 2)
      return false
    if (!validTerms(rule.replaceOnly) || rule.replaceOnly[0] === rule.replaceOnly[1]) return false
  }
  return Object.keys(rule).every(key => ['pattern', 'preserveOriginal', 'replaceOnly'].includes(key))
}

function validTerms(terms) {
  return terms === undefined ||
    (Array.isArray(terms) && terms.every(term => typeof term === 'string' && term))
}

function validPattern(pattern) {
  if (pattern === undefined) return true
  if (typeof pattern !== 'string' || !pattern) return false
  new RegExp(pattern, 'iu')
  return true
}

function validPlan(expected) {
  if (!planChanges.includes(expected?.change)) return false
  if (Object.keys(expected).some(key => !planFields.includes(key))) return false
  if (expected.skill !== undefined && !skills.includes(expected.skill)) return false
  if (expected.skipSkill !== undefined) {
    const skipped = [expected.skipSkill].flat()
    if (!skipped.length || skipped.some(name => !skills.includes(name) || name === expected.skill))
      return false
  }
  if (expected.questions !== undefined && ![0, 1].includes(expected.questions)) return false
  if (!validPattern(expected.answerPattern) || !validPattern(expected.planPattern)) return false
  if (expected.action !== undefined && !actions.includes(expected.action)) return false
  const terms = [expected.contains, expected.excludes, expected.answer, expected.nodeCheck]
  if (!terms.every(validTerms) || expected.nodeCheck?.length === 0) return false
  return Object.values(expected.files ?? {}).every(validFileRule)
}

function validRead(path, project) {
  return /^docs\/[\w-]+\.md$/.test(path) && lstatSync(join(project, path)).isFile()
}

const reviewFields = ['spawns', 'status', 'answer', 'answerPattern', 'handoff', 'assigned']

function validReview(expected) {
  if (![0, 1].includes(expected?.spawns)) return false
  const { spawns, status, answer, answerPattern, handoff } = expected
  if (Object.keys(expected).some(key => !reviewFields.includes(key))) return false
  if (expected.assigned !== undefined && (spawns || expected.assigned !== true)) return false
  if ((spawns || status !== undefined) && !['findings', 'no_findings', 'blocked'].includes(status))
    return false
  if (!spawns && handoff !== undefined) return false
  return validTerms(answer) && validTerms(handoff) && validPattern(answerPattern)
}

function validateCase({ id, steps, seed }, suite) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id) || !Array.isArray(steps) || !steps.length)
    throw Error('Invalid case')
  if (seed && !validId(suite.seeds?.[seed]?.id)) throw Error('Unknown seed')
  const validators = {
    plans: validPlan,
    reviewer: validReview,
    routing: paths => Array.isArray(paths) && paths.every(path => validRead(path, suite.project)),
  }
  for (const [index, step] of steps.entries()) {
    const { prompt, expected, implementation, includeReview } = step
    if (implementation !== undefined || includeReview !== undefined) {
      if (suite.mode !== 'reviewer' || step.fresh !== true || implementation !== true)
        throw Error('Implementation requires a fresh reviewer suite step')
      if (includeReview !== undefined && (includeReview !== true || steps[index - 1]?.expected.spawns !== 1))
        throw Error('Missing previous review')
    }
    if (steps[index - 1]?.implementation && step.fresh !== true)
      throw Error('Review must start in a fresh read-only session')
    const valid = implementation ? validPlan(expected) : validators[suite.mode](expected)
    if (typeof prompt !== 'string' || !prompt.trim() || !valid) throw Error('Invalid step in ' + id)
  }
}

export function loadSuite(folder, ids = []) {
  if (!folder) throw Error('Usage: npm run eval -- SUITE_DIR [CASE_ID ...]')
  const project = resolve(folder, 'project')
  const data = JSON.parse(readFileSync(join(folder, 'suite.json'), 'utf8'))
  const suite = Array.isArray(data) ? { mode: 'routing', cases: data } : data
  if (!['routing', 'plans', 'reviewer'].includes(suite.mode)) throw Error('Invalid mode')
  const cases = suite.cases.filter(c => !ids.length || ids.includes(c.id))
  const selected = new Set(cases.map(c => c.id))
  if (!cases.length || selected.size !== cases.length || ids.some(id => !selected.has(id)))
    throw Error('Invalid case selection')
  for (const test of cases) validateCase(test, { ...suite, project })
  return { ...suite, project, cases }
}
