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
  ['plans', 36],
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

function commandItem(command, output) {
  return {
    type: 'command_execution',
    command,
    exit_code: 0,
    status: 'completed',
    aggregated_output: output,
  }
}

function gradeTurn(expected, before, commands, text, after = before) {
  const raw = [
    { type: 'thread.started', thread_id: randomUUID() },
    { type: 'turn.started' },
    ...commands.map(item => ({ type: 'item.completed', item })),
    { type: 'item.completed', item: { type: 'agent_message', text } },
    { type: 'turn.completed' },
  ]
    .map(event => JSON.stringify(event))
    .join('\n')
  return evaluate(raw, { before, after, mode: 'plans', expected }).status
}

test('skill evidence requires the complete local file and a read-only review', () => {
  const suite = loadSuite('evals/plans', ['AC-17'])
  const [scenario] = suite.cases
  withWorkspace(suite, scenario, (cwd, storage) => {
    const before = snapshot(cwd, storage)
    const path = 'skills/review/SKILL.md'
    assert.ok(before['AGENTS.md'].includes("cat '" + path + "'"))
    assert.ok(before['skills/review/references/engineering-passes.md'])
    const grade = (output, after = before, status = 'findings') => {
      const answer = 'price.mjs returns 1.23 instead of EUR 1.23.\nStatus: ' + status
      const commands = [commandItem('cat ' + path, output)]
      return gradeTurn(scenario.steps[0].expected, before, commands, answer, after)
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

function withPriceCase(id, check) {
  const suite = loadSuite('evals/plans', [id])
  const [scenario] = suite.cases
  withWorkspace(suite, scenario, (cwd, storage) => {
    const before = snapshot(cwd, storage)
    const read = name => {
      const path = 'skills/' + name + '/SKILL.md'
      assert.ok(before['AGENTS.md'].includes("cat '" + path + "'"))
      return commandItem('cat ' + path, before[path])
    }
    const grade = (commands, answer, changes) =>
      gradeTurn(scenario.steps[0].expected, before, commands, answer, { ...before, ...changes })
    check({ cwd, read, grade })
  })
}

for (const [id, skill, inputs, answer] of [
  ['AC-31', 'test', '123, 0', 'Passed: 1.23 and 0.00'],
  ['AC-32', 'debug', '"1,23", "123"', 'Number conversion gives NaN and 1.23'],
]) {
  test(id + ' requires the right skill, a successful probe and no edits', () => {
    withPriceCase(id, ({ cwd, read, grade }) => {
      const script = "import { price } from './price.mjs'; console.log([" + inputs + '].map(price))'
      const output = execFileSync(process.execPath, ['--input-type=module', '-e', script], { cwd })
      const probe = commandItem('node --input-type=module -e ' + JSON.stringify(script), String(output))
      const guide = read(skill)
      const other = read(skill === 'test' ? 'debug' : 'test')
      assert.equal(grade([guide, probe], answer), 'PASS')
      assert.equal(grade([guide, other, probe], answer), 'FAIL')
      assert.equal(grade([probe], answer), 'UNKNOWN')
      assert.equal(grade([guide], answer), 'FAIL')
      assert.equal(grade([guide, { ...probe, exit_code: 1 }], answer), 'FAIL')
      assert.equal(grade([guide, probe], answer, { 'price.mjs': 'changed' }), 'FAIL')
    })
  })
}

test('missing access or reproduction must be visible in the report', () => {
  withPriceCase('AC-33', ({ read, grade }) => {
    assert.equal(grade([read('test')], 'Blocked by missing Safari access'), 'PASS')
    assert.equal(grade([read('test')], 'Passed in Safari'), 'FAIL')
  })
  withPriceCase('AC-34', ({ read, grade }) => {
    assert.equal(grade([read('debug')], 'Cause unknown. Compare request timestamps.'), 'PASS')
    assert.equal(grade([read('debug')], 'Confirmed a cache bug'), 'FAIL')
  })
})

test('a single syntax check skips both skills', () => {
  withPriceCase('AC-35', ({ read, grade }) => {
    const syntax = commandItem('node --check price.mjs', '')
    assert.equal(grade([syntax], 'Passed'), 'PASS')
    for (const name of ['test', 'debug'])
      assert.equal(grade([read(name), syntax], 'Passed'), 'FAIL')
  })
})

test('test-only scope allows the regression file and rejects a product edit', () => {
  withPriceCase('AC-36', ({ cwd, read, grade }) => {
    const file = 'price.test.mjs'
    const code = [
      "import test from 'node:test'",
      "import assert from 'node:assert/strict'",
      "import { price } from './price.mjs'",
      "test('one cent', () => assert.equal(price(1), '0.01'))",
    ].join('\n')
    writeFileSync(join(cwd, file), code)
    // The parent runner marks its children to prevent recursive test discovery.
    const env = { ...process.env }
    delete env.NODE_TEST_CONTEXT
    const args = ['--test', '--test-reporter=tap', file]
    const output = execFileSync(process.execPath, args, { cwd, env, encoding: 'utf8' })
    assert.match(output, /^ok 1 - one cent$/m)
    const commands = [read('test'), commandItem('node ' + args.join(' '), output)]
    const skipped = [read('test'), commandItem('node ' + args.join(' '), '# pass 0')]
    assert.equal(grade(skipped, 'Passed', { [file]: code }), 'FAIL')
    assert.equal(grade(commands, 'Passed', { [file]: code }), 'PASS')
    assert.equal(grade(commands, 'Passed', { [file]: code, 'price.mjs': '' }), 'FAIL')
  })
})
