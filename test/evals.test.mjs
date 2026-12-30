import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { loadSuite } from '../src/eval/suite.mjs'
import { gradeRun, runSuite } from '../src/eval/run.mjs'

for (const [mode, count] of [
  ['routing', 10],
  ['plans', 11],
]) {
  test('validate the shared ' + mode + ' regression cases', () => {
    const suite = loadSuite('evals/' + mode)
    assert.equal(suite.mode, mode)
    assert.ok(existsSync(suite.project))
    for (let n = 1; n <= count; n++) {
      const id = 'AC-' + String(n).padStart(2, '0')
      assert.ok(
        suite.cases.some(item => item.id === id),
        'Missing ' + id,
      )
    }
  })
}

// A completed turn with no guide reads passes AC-06 and fails AC-01.
function noReads({ prefix, prompt }) {
  const raw = [
    { type: 'thread.started', thread_id: randomUUID() },
    { type: 'turn.started' },
    { type: 'item.completed', item: { type: 'agent_message', text: 'Ready' } },
    { type: 'turn.completed' },
  ]
    .map(event => JSON.stringify(event))
    .join('\n')
  writeFileSync(prefix + '.jsonl', raw)
  return { message: prompt, raw }
}

for (const status of ['PASS', 'FAIL', 'UNKNOWN', 'exception']) {
  test('clean the run directory after ' + status, () => {
    const suite = loadSuite('evals/routing', [status === 'PASS' ? 'AC-06' : 'AC-01'])
    let dir
    function runTurn(input) {
      dir = dirname(dirname(input.prefix))
      if (status === 'exception') throw Error('Interrupted')
      if (status === 'UNKNOWN') return { message: input.prompt, raw: '', error: 'No trace' }
      return noReads(input)
    }
    const run = () => runSuite(suite, { version: 'test', runTurn })
    if (status === 'exception') assert.throws(run, /Interrupted/)
    else assert.equal(run().summary[status], 1)
    assert.ok(dir && !existsSync(dir))
    assert.ok(existsSync(suite.project))
  })
}

test('keep allows replay without keeping the temporary Git project', t => {
  const suite = loadSuite('evals/routing', ['AC-06'])
  let dir
  function runTurn(input) {
    dir = dirname(dirname(input.prefix))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    return noReads(input)
  }
  const result = runSuite(suite, { version: 'test', runTurn, keep: true })
  assert.ok(existsSync(join(dir, 'report.json')))
  assert.deepEqual(gradeRun(dir).summary, result.summary)
  assert.ok(existsSync(join(dir, 'manifest.json')))
})
