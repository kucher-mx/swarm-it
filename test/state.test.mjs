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

test('planning checks detect extra questions and missing decision progress', () => {
  const expected = { change: 'unchanged', questions: 1, answer: ['1/2'], answerPattern: 'comma' }
  const grade = answer =>
    checkPlans({ ...turn, answer }, { before, after: before, expected }).failures
  assert.deepEqual(grade('1/2 resolved. Comma?'), [])
  assert.equal(grade('1/2 resolved. Comma? Locale?').length, 1)
  assert.equal(grade('1/3 resolved. Comma?').length, 1)
  assert.equal(grade('1/2 resolved. Locale?').length, 1)
  assert.equal(grade('1/2 resolved. Comma.').length, 1)
})

test('a skill path in the guide differs from a verified or partial read', () => {
  const path = 'skills/plan/SKILL.md'
  const files = { [path]: 'Full planner text' }
  const expected = { change: 'absent', skipSkill: 'plan' }
  const grade = (command, output) => {
    const commands = [{ command, aggregated_output: output, exit_code: 0, status: 'completed' }]
    return checkPlans({ ...turn, commands }, { before: files, after: files, expected }).failures
  }
  assert.deepEqual(grade('cat AGENTS.md', 'cat ' + path), [])
  assert.equal(grade('cat ' + path, files[path]).length, 1)
  assert.throws(() => grade('cat ' + path, 'Full'), /Incomplete skill evidence/)
})

test('replaceOnly allows the currency correction but rejects unrelated edits', () => {
  const expected = {
    change: 'absent',
    files: { 'price.mjs': { replaceOnly: ['USD', 'EUR'], pattern: 'EUR' } },
  }
  const grade = content => checkPlans(turn, {
    before: { 'price.mjs': 'price(123) USD' },
    after: { 'price.mjs': content },
    expected,
  }).failures
  assert.deepEqual(grade('price(123) EUR'), [])
  assert.equal(grade('price(456) EUR').length, 1)
  assert.equal(grade('price(123) USD EUR').length, 1)
})

test('Node evidence excludes plan saves, failed runs and chat claims', () => {
  const expected = { change: 'absent', nodeCheck: ['EUR', '1.23'] }
  const grade = (command, exit_code = 0) => checkPlans({
    answer: 'EUR 1.23',
    commands: [{ status: 'completed', command, exit_code, aggregated_output: 'EUR 1.23' }],
  }, { before: {}, after: {}, expected }).failures
  assert.equal(grade('node src/plan.mjs save plan-a abc stage').length, 1)
  assert.equal(grade('cat price.mjs').length, 1)
  assert.equal(grade('node verify.mjs', 1).length, 1)
  assert.deepEqual(grade('node verify.mjs'), [])
})
