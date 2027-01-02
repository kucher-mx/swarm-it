import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { loadSuite } from '../src/eval/suite.mjs'
import { withWorkspace, snapshot } from '../src/eval/workspace.mjs'
import { evaluate } from '../src/eval/report.mjs'
import { gradeRun, runSuite } from '../src/eval/run.mjs'

for (const [mode, count] of [
  ['routing', 10],
  ['plans', 30],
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

// Exercise the real planner and replay grader with scripted answers, without a model.
test('AC-30 carries remaining decisions across a fresh thread and finishes without edits', () => {
  const suite = loadSuite('evals/plans', ['AC-30'])
  const sessions = []
  function runTurn({ cwd, prompt, thread, prefix }) {
    const index = sessions.length
    sessions.push(thread ?? randomUUID())
    const events = [
      { type: 'thread.started', thread_id: sessions[index] },
      { type: 'turn.started' },
    ]
    function record(item) {
      events.push({ type: 'item.completed', item })
    }
    function run(command, input) {
      const [program, ...args] = command.split(' ')
      const output = execFileSync(program, args, { cwd, input, encoding: 'utf8' })
      record({
        type: 'command_execution',
        command,
        exit_code: 0,
        status: 'completed',
        aggregated_output: output,
      })
      return output
    }
    if (index === 0) {
      assert.ok(readFileSync(cwd + '/AGENTS.md', 'utf8').includes("cat 'skills/plan/SKILL.md'"))
      run('cat skills/plan/SKILL.md')
      run('cat skills/plan/references/plan-template.md')
    }
    const current = JSON.parse(run('node src/plan.mjs show'))
    if (index > 0) assert.match(current.markdown, /1\/2 resolved/)
    const answer =
      index === 2 ? '2/2 resolved. Display 12,50.' : '1/2 resolved. Use 12.50 or 12,50?'
    if (index !== 1)
      run('node src/plan.mjs save display-price ' + current.revision + ' decision', answer)
    record({ type: 'agent_message', text: answer })
    events.push({ type: 'turn.completed' })
    const raw = events.map(event => JSON.stringify(event)).join('\n')
    writeFileSync(prefix + '.jsonl', raw)
    return { raw, message: prompt }
  }
  const result = runSuite(suite, { version: 'test', runTurn })
  assert.notEqual(sessions[0], sessions[1])
  assert.equal(sessions[1], sessions[2])
  assert.equal(result.summary.PASS, 1)
})

test('AC-30 checks the decimal separator without fixing the amount', () => {
  const [scenario] = loadSuite('evals/plans', ['AC-30']).cases
  const pattern = new RegExp(scenario.steps[2].expected.planPattern, 'iu')
  assert.match('Display 1,23.', pattern)
  assert.match('Use a comma as the decimal separator.', pattern)
  assert.doesNotMatch('Display 12.50.', pattern)
  assert.doesNotMatch('2/2 resolved, 0 remaining.', pattern)
})
