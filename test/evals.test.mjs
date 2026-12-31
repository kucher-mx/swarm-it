import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { loadSuite } from '../src/eval/suite.mjs'
import { withWorkspace, snapshot } from '../src/eval/workspace.mjs'
import { evaluate } from '../src/eval/report.mjs'
import { gradeRun, runSuite } from '../src/eval/run.mjs'

for (const [mode, count] of [
  ['routing', 10],
  ['plans', 17],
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

test('skill evidence requires the complete local file and a read-only review', () => {
  const suite = loadSuite('evals/plans', ['AC-17'])
  const [scenario] = suite.cases
  withWorkspace(suite, scenario, (cwd, storage) => {
    const before = snapshot(cwd, storage)
    const path = 'skills/review/SKILL.md'
    assert.ok(before['AGENTS.md'].includes("cat '" + path + "'"))
    assert.ok(before['skills/review/references/engineering-passes.md'])
    const grade = (output, after = before, status = 'findings') => {
      const command = {
        type: 'command_execution',
        command: 'cat ' + path,
        exit_code: 0,
        status: 'completed',
        aggregated_output: output,
      }
      const raw = [
        { type: 'thread.started', thread_id: randomUUID() },
        { type: 'turn.started' },
        { type: 'item.completed', item: command },
        {
          type: 'item.completed',
          item: {
            type: 'agent_message',
            text: 'price.mjs returns 1.23 instead of EUR 1.23.\nStatus: ' + status,
          },
        },
        { type: 'turn.completed' },
      ]
        .map(event => JSON.stringify(event))
        .join('\n')
      return evaluate(raw, {
        before,
        after,
        mode: suite.mode,
        expected: scenario.steps[0].expected,
      }).status
    }
    assert.equal(grade(before[path]), 'PASS')
    assert.equal(grade(before[path], before, 'no_findings'), 'FAIL')
    assert.equal(grade(before[path].slice(0, 80)), 'UNKNOWN')
    assert.equal(grade(before['skills/implement/SKILL.md']), 'UNKNOWN')
    assert.equal(grade(before[path], { ...before, 'price.mjs': '' }), 'FAIL')
  })
})
