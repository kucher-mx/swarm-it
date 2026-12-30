import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { loadSuite } from '../src/eval/suite.mjs'
import { collect, writeJson } from '../src/eval/collect.mjs'
import { report } from '../src/eval/report.mjs'

function suiteDirectory(t) {
  const dir = mkdtempSync(join(tmpdir(), 'suite-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'project'))
  return dir
}

// Substitute only the network-facing process. Exercise real Git, CLI, snapshots and replay.
test('a new thread can recover a seeded plan without seeing the expected answer', t => {
  const dir = suiteDirectory(t)
  const expected = { change: 'unchanged', answer: ['ORBIT'], action: 'show' }
  const steps = [
    { prompt: 'Inspect', expected },
    { prompt: 'Continue', fresh: true, expected },
  ]
  const seeds = { demo: { id: 'check-plan', markdown: '# ORBIT' } }
  writeJson(join(dir, 'suite.json'), {
    mode: 'plans',
    seeds,
    cases: [{ id: 'resume', seed: 'demo', steps }],
  })
  const suite = loadSuite(dir)
  const inputs = []
  function fakeTurn(input) {
    inputs.push(input)
    const { cwd, prefix, prompt } = input
    const output = execFileSync(process.execPath, ['src/plan.mjs', 'show'], {
      cwd,
      encoding: 'utf8',
    })
    const plan = JSON.parse(output)
    assert.ok(plan.file.startsWith(join(cwd, '.swarm-it') + '/'))
    const events = [
      { type: 'thread.started', thread_id: randomUUID() },
      { type: 'turn.started' },
      {
        type: 'item.completed',
        item: {
          type: 'command_execution',
          command: 'node src/plan.mjs show',
          aggregated_output: output,
          exit_code: 0,
        },
      },
      { type: 'item.completed', item: { type: 'agent_message', text: plan.markdown } },
      { type: 'turn.completed' },
    ]
    const raw = events.map(event => JSON.stringify(event)).join('\n')
    writeFileSync(prefix + '.jsonl', raw)
    return { message: prompt, raw }
  }
  collect(suite, suite.cases[0], dir, fakeTurn)
  t.after(() => rmSync(inputs[0].cwd, { recursive: true, force: true }))
  assert.deepEqual(
    inputs.map(input => input.thread),
    [undefined, undefined],
  )
  assert.deepEqual(
    inputs.map(input => input.prompt),
    ['Inspect', 'Continue'],
  )
  const manifest = { cases: [{ id: 'resume', steps: 2 }] }
  assert.equal(report(dir, manifest).summary.PASS, 1)
  rmSync(join(dir, 'resume', '2.jsonl'))
  assert.equal(report(dir, manifest).summary.UNKNOWN, 1)
})

test('reject unknown checks before starting Codex', t => {
  const dir = suiteDirectory(t)
  const steps = [{ prompt: 'plan', expected: { change: 'created', typo: true } }]
  writeJson(join(dir, 'suite.json'), { mode: 'plans', cases: [{ id: 'case', steps }] })
  assert.throws(() => loadSuite(dir), /Invalid step/)
})
