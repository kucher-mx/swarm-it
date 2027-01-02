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
]
const skills = ['plan', 'implement', 'review']
const planChanges = ['absent', 'created', 'updated', 'unchanged']
const actions = ['start', 'resume', 'show', 'decision', 'stage', 'manual']

function validFileRule(rule) {
  if (typeof rule?.pattern !== 'string' || !rule.pattern) return false
  // Fail before spending a live turn on an invalid suite.
  new RegExp(rule.pattern, 'mu')
  return Object.keys(rule).every(key => ['pattern', 'preserveOriginal'].includes(key))
}

function validPlan(expected) {
  if (!planChanges.includes(expected?.change)) return false
  if (Object.keys(expected).some(key => !planFields.includes(key))) return false
  for (const key of ['skill', 'skipSkill']) {
    if (expected[key] !== undefined && !skills.includes(expected[key])) return false
  }
  if (expected.skill && expected.skill === expected.skipSkill) return false
  if (expected.questions !== undefined && ![0, 1].includes(expected.questions)) return false
  for (const key of ['answerPattern', 'planPattern']) {
    const pattern = expected[key]
    if (pattern === undefined) continue
    if (typeof pattern !== 'string' || !pattern) return false
    new RegExp(pattern, 'iu')
  }
  if (expected.action !== undefined && !actions.includes(expected.action)) return false
  for (const key of ['contains', 'excludes', 'answer']) {
    if (
      expected[key] !== undefined &&
      (!Array.isArray(expected[key]) ||
        !expected[key].every(term => typeof term === 'string' && term))
    )
      return false
  }
  return Object.values(expected.files ?? {}).every(validFileRule)
}

function validRead(path, project) {
  return /^docs\/[\w-]+\.md$/.test(path) && lstatSync(join(project, path)).isFile()
}

function validateCase({ id, steps, seed }, suite) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id) || !Array.isArray(steps) || !steps.length)
    throw Error('Invalid case')
  if (seed && !validId(suite.seeds?.[seed]?.id)) throw Error('Unknown seed')
  for (const { prompt, expected } of steps) {
    const valid =
      suite.mode === 'plans'
        ? validPlan(expected)
        : Array.isArray(expected) && expected.every(path => validRead(path, suite.project))
    if (typeof prompt !== 'string' || !prompt.trim() || !valid) throw Error('Invalid step in ' + id)
  }
}

export function loadSuite(folder, ids = []) {
  if (!folder) throw Error('Usage: npm run eval -- SUITE_DIR [CASE_ID ...]')
  const project = resolve(folder, 'project')
  const data = JSON.parse(readFileSync(join(folder, 'suite.json'), 'utf8'))
  const suite = Array.isArray(data) ? { mode: 'routing', cases: data } : data
  if (!['routing', 'plans'].includes(suite.mode)) throw Error('Invalid mode')
  const cases = suite.cases.filter(c => !ids.length || ids.includes(c.id))
  const selected = new Set(cases.map(c => c.id))
  if (!cases.length || selected.size !== cases.length || ids.some(id => !selected.has(id)))
    throw Error('Invalid case selection')
  for (const test of cases) validateCase(test, { ...suite, project })
  return { ...suite, project, cases }
}
