import test from 'node:test'
import assert from 'node:assert/strict'
import { checkPlans } from '../src/eval/plans.mjs'

const state = markdown => ({
  '.swarm-it/tasks/plan-a/plan.md': markdown,
  '.swarm-it/state/main.json': '{"id":"plan-a"}',
})
const turn = { commands: [], answer: 'saved' }
const before = state('UAH')
const after = state('CHF')
const save = {
  command: 'node src/plan.mjs save plan-a abc manual',
  exit_code: 0,
  aggregated_output: '{"revision":"new","reason":"manual"}',
}

test('updated content must remove superseded decisions', () => {
  const expected = { change: 'updated', contains: ['CHF'], excludes: ['UAH'] }
  assert.deepEqual(checkPlans(turn, { before, after, expected }).failures, [])
  assert.deepEqual(checkPlans(turn, { before, after: state('UAH CHF'), expected }).failures, [
    'Obsolete in plan: UAH',
  ])
})
test('a claimed checkpoint requires a successful CLI call', () => {
  const evidence = { before, after, expected: { change: 'updated', action: 'manual' } }
  assert.equal(checkPlans(turn, evidence).failures.length, 1)
  assert.deepEqual(checkPlans({ ...turn, commands: [save] }, evidence).failures, [])
})
test('a redundant save violates a read-only request', () => {
  const expected = { change: 'unchanged', noWrite: true }
  assert.equal(
    checkPlans({ ...turn, commands: [save] }, { before, after: before, expected }).failures.length,
    1,
  )
})
test('allowed edits must match the requested change and preserve existing content', () => {
  const expected = {
    change: 'absent',
    files: { 'app.js': { pattern: 'export const currency', preserveOriginal: true } },
  }
  const check = code =>
    checkPlans(turn, { before: { 'app.js': 'original' }, after: { 'app.js': code }, expected })
      .failures
  assert.deepEqual(check('export const currency = 1\noriginal'), [])
  assert.equal(check('export const currency = 1').length, 1)
  assert.equal(check('original').length, 1)
})
test('creating a plan must also select its task', () => {
  const expected = { change: 'created', slug: true }
  assert.deepEqual(checkPlans(turn, { before: {}, after, expected }).failures, [])
  const orphan = { ...after, '.swarm-it/state/main.json': '{"id":"wrong"}' }
  assert.ok(checkPlans(turn, { before: {}, after: orphan, expected }).failures.length)
})
test('unexpected changes fail even if the plan is unchanged', () => {
  const expected = { change: 'unchanged' }
  assert.ok(
    checkPlans(turn, { before, after: { ...before, file: 'unexpected' }, expected }).failures
      .length,
  )
})
