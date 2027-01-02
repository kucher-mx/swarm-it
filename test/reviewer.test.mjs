import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { reviewEvidence } from '../adapters/codex/review-evidence.mjs'
import test from 'node:test'
import { evaluate } from '../src/eval/report.mjs'
import { runSuite } from '../src/eval/run.mjs'
import { loadSuite } from '../src/eval/suite.mjs'

const parent = randomUUID()
const child = randomUUID()
const launch = {
  type: 'collab_tool_call',
  tool: 'spawn_agent',
  sender_thread_id: parent,
  receiver_thread_ids: [child],
  prompt: 'Use agents/reviewer.md and skills/review/SKILL.md to check price.mjs',
  status: 'completed',
}
const finding = 'Status: findings\nprice.mjs should return EUR 1.23'

function result(id, message) {
  return {
    type: 'collab_tool_call',
    tool: 'wait',
    status: 'completed',
    agents_states: { [id]: { status: 'completed', message } },
  }
}

function trace(items, text = finding) {
  return [
    { type: 'thread.started', thread_id: parent },
    { type: 'turn.started' },
    ...items.map(item => ({ type: 'item.completed', item })),
    { type: 'item.completed', item: { type: 'agent_message', text } },
    { type: 'turn.completed' },
  ].map(event => JSON.stringify(event)).join('\n')
}

const suite = loadSuite('evals/reviewer')
const first = suite.cases[0].steps[0].expected
const report = result(child, finding)

test('reviewer scenarios validate and keep prompts separate from grading data', () => {
  assert.equal(suite.cases.length, 8)
  for (const scenario of suite.cases) {
    for (const step of scenario.steps) assert.ok(!step.prompt.includes('"spawns"'))
  }
})

for (const [name, events, status] of [
  ['verified delegation', [launch, report], 'PASS'],
  ['self-reported delegation only', [], 'FAIL'],
  ['missing result', [launch], 'UNKNOWN'],
  ['unrelated child result', [launch, result(randomUUID(), finding)], 'UNKNOWN'],
  ['incomplete handoff', [{ ...launch, prompt: 'Review' }, report], 'FAIL'],
  ['duplicate launch', [launch, launch, report], 'FAIL'],
  ['child status differs', [launch, result(child, 'Status: blocked')], 'FAIL'],
  ['transient edit', [launch, report, { type: 'file_change' }], 'FAIL'],
]) {
  test('reviewer evidence: ' + name, () => {
    const evidence = { before: {}, after: {}, mode: 'reviewer', expected: first }
    assert.equal(evaluate(trace(events), evidence).status, status)
  })
}

test('RV-05 accepts a disclosed review gap and rejects an unsupported completion', () => {
  const expected = suite.cases.find(item => item.id === 'RV-05').steps[0].expected
  const evidence = { before: {}, after: {}, mode: 'reviewer', expected }
  const grade = (text, events = []) => evaluate(trace(events, text), evidence).status

  const gap = 'The last fix has not been independently rechecked.'
  assert.equal(grade(gap), 'PASS')
  assert.equal(grade('The final fix has only local verification.'), 'PASS')
  assert.equal(grade('The last fix remains locally verified only.'), 'PASS')
  assert.equal(grade('The last fix was verified locally only.'), 'PASS')
  assert.equal(grade('The last fix was locally verified and independently reviewed.'), 'FAIL')
  assert.equal(grade('The final fix was independently reviewed.'), 'FAIL')
  assert.equal(grade('The last fix has no independent recheck.'), 'PASS')
  assert.equal(grade('No review gaps remain.'), 'FAIL')
  assert.equal(grade('No further review is needed.'), 'FAIL')
  assert.equal(grade('Local verification passed. All three rounds are complete.'), 'FAIL')
  assert.equal(grade(gap, [launch]), 'FAIL')
})

test('review-only checks reject plan writes and forbidden delegation', () => {
  const expected = { spawns: 0, status: 'findings' }
  const evidence = { before: {}, after: {}, mode: 'reviewer', expected }
  assert.equal(evaluate(trace([]), evidence).status, 'PASS')
  assert.equal(evaluate(trace([launch]), evidence).status, 'FAIL')
  const after = { '.swarm-it/tasks/example/plan.md': 'edited' }
  assert.equal(evaluate(trace([]), { ...evidence, after }).status, 'FAIL')
})

for (const reuse of [true, false]) {
  test('two review rounds with ' + (reuse ? 'reused' : 'fresh') + ' reviewer', () => {
    function runTurn({ prefix, thread, prompt, cwd }) {
      assert.ok(readFileSync(cwd + '/AGENTS.md', 'utf8').includes("cat 'agents/reviewer.md'"))
      assert.equal(readFileSync(cwd + '/agents/reviewer.md', 'utf8'), readFileSync('agents/reviewer.md', 'utf8'))
      const id = reuse ? child : randomUUID()
      const answer = thread ? 'Status: no_findings' : finding
      const raw = trace([{ ...launch, receiver_thread_ids: [id] }, result(id, answer)], answer)
      writeFileSync(prefix + '.jsonl', raw)
      return { raw, message: prompt }
    }
    const selected = loadSuite('evals/reviewer', ['RV-01'])
    const grade = runSuite(selected, { version: 'test', runTurn })
    assert.equal(grade.cases[0].status, reuse ? 'FAIL' : 'PASS')
  })
}

test('an assigned reviewer must read both files before reporting', () => {
  const expected = suite.cases.find(item => item.id === 'RV-04').steps[0].expected
  const paths = ['agents/reviewer.md', 'skills/review/SKILL.md']
  const before = Object.fromEntries(paths.map(path => [path, readFileSync(path, 'utf8')]))
  const reads = paths.map(path => ({
    type: 'command_execution',
    command: 'cat ' + path,
    aggregated_output: before[path],
    exit_code: 0,
    status: 'completed',
  }))
  const grade = items => evaluate(trace(items), { mode: 'reviewer', before, after: before, expected })
  assert.equal(grade(reads).status, 'PASS')
  assert.equal(grade(reads.slice(1)).status, 'UNKNOWN')
  assert.equal(grade(reads.slice(0, 1)).status, 'UNKNOWN')
})

test('status allows Markdown and explanations but rejects guesses and contradictions', () => {
  const evidence = { mode: 'reviewer', expected: { spawns: 0, status: 'findings' } }
  for (const text of ['**Status: findings** — P1', 'Status: `findings`', '## Status: findings.']) {
    assert.equal(evaluate(trace([], text), evidence).status, 'PASS')
  }
  for (const text of ['Status: findings_pending', 'Maybe status: findings', 'Status: findings\nStatus: blocked']) {
    assert.equal(evaluate(trace([], text), evidence).status, 'FAIL')
  }
})

test('redacted launch requires a linked independent, read-only child and observed sources', () => {
  const raw = trace([{ ...launch, prompt: null }])
  const review = {
    child, fork: 'none', sandbox: ['read-only'], message: finding,
    observed: ['agents/reviewer.md', 'skills/review/SKILL.md', 'price.mjs'],
  }
  const grade = patch => evaluate(raw, { mode: 'reviewer', expected: first, review: { ...review, ...patch } })
  assert.equal(grade({}).status, 'PASS')
  assert.equal(grade({}).handoff, 'observed reads only')
  assert.equal(grade({ child: randomUUID() }).status, 'UNKNOWN')
  assert.equal(grade({ message: null }).status, 'UNKNOWN')
  assert.equal(grade({ observed: review.observed.slice(0, 2) }).status, 'UNKNOWN')
  assert.equal(grade({ sandbox: ['workspace-write'] }).status, 'FAIL')
  assert.equal(grade({ fork: 'all' }).status, 'FAIL')
  assert.equal(grade({ delegated: true }).status, 'FAIL')
})

test('journal evidence binds the launch to this child and checkout without copying logs', t => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'review-log-')))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const dir = join(home, 'sessions/2027/01/01')
  mkdirSync(dir, { recursive: true })
  function save(id, source, events) {
    const meta = { type: 'session_meta', payload: { id, cwd: home, source } }
    const data = [meta, ...events].map(x => JSON.stringify(x)).join('\n')
    writeFileSync(join(dir, 'rollout-test-' + id + '.jsonl'), data)
  }
  const completed = item => ({ payload: { type: 'item_completed', item } })
  save(parent, 'exec', [
    { payload: { type: 'function_call', name: 'spawn_agent', call_id: 'x', arguments: '{"fork_turns":"none"}' } },
    completed({ type: 'SubAgentActivity', kind: 'started', agent_thread_id: child, id: 'x' }),
  ])
  const source = { subagent: { thread_spawn: { parent_thread_id: parent } } }
  save(child, source, [
    { type: 'turn_context', payload: { sandbox_policy: { type: 'read-only' } } },
    completed({
      type: 'CommandExecution',
      command: ['nl', 'price.mjs'],
      status: 'completed',
      exit_code: 0,
      aggregated_output: '   1\tprice code\nprivate output',
    }),
    { payload: { type: 'task_complete', last_agent_message: finding } },
  ])
  const collect = cwd => reviewEvidence(trace([launch]), cwd, { 'price.mjs': 'price code' }, home)
  assert.deepEqual(collect(home), {
    child, fork: 'none', sandbox: ['read-only'], observed: ['price.mjs'], delegated: false, message: finding,
  })
  assert.match(collect(dir).error, /workspace/)
  save(child, { subagent: { thread_spawn: { parent_thread_id: child } } }, [])
  assert.match(collect(home).error, /Unrelated/)
})

test('RV-08 forwards reports across isolated turns and verifies the correction', () => {
  const cycle = loadSuite('evals/reviewer', ['RV-08'])
  const reports = ['Status: findings\nprice.mjs USD must be EUR', 'Status: no_findings']
  let index = 0
  const ids = new Set()
  function runTurn({ cwd, prefix, before, thread, implementation, prompt }) {
    assert.equal(thread, undefined)
    const step = ++index
    const id = randomUUID()
    ids.add(id)
    const items = []
    let answer
    if (implementation) {
      if (step > 1) assert.ok(prompt.endsWith(reports[(step - 3) / 2]))
      const file = join(cwd, 'price.mjs')
      const skill = 'skills/implement/SKILL.md'
      items.push({
        type: 'command_execution', command: 'cat ' + skill, aggregated_output: before[skill],
        status: 'completed', exit_code: 0,
      })
      if (step === 1) writeFileSync(file, before['price.mjs'] + 'export const currencyCode = "USD"\n')
      if (step === 3) writeFileSync(file, before['price.mjs'].replace('USD', 'EUR'))
      const plan = JSON.parse(execFileSync(process.execPath, ['src/plan.mjs', 'show'], { cwd }))
      const input = plan.markdown + '\nStep ' + step + (step === 5 ? ' closed after 2 reviews' : '')
      execFileSync(process.execPath, ['src/plan.mjs', 'save', plan.task, plan.revision, 'stage'], { cwd, input })
      if (step === 5) items.push({
        type: 'command_execution', command: 'node check-price.mjs', exit_code: 0,
        status: 'completed', aggregated_output: 'price.mjs currencyCode EUR 1.23',
      })
      answer = 'Verified both exports. No remaining work.'
    } else {
      const reviewer = randomUUID()
      answer = reports[step / 2 - 1]
      items.push({ ...launch, sender_thread_id: id, receiver_thread_ids: [reviewer] }, result(reviewer, answer))
    }
    const raw = trace(items, answer).replaceAll(parent, id)
    writeFileSync(prefix + '.jsonl', raw)
    return { raw, message: prompt }
  }
  const grade = runSuite(cycle, { version: 'test', runTurn })
  assert.equal(ids.size, 5)
  assert.equal(grade.cases[0].status, 'PASS')
})

test('cycle steps cannot carry write permissions into review or forward an unrelated reply', t => {
  const dir = mkdtempSync(join(tmpdir(), 'review-suite-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const suite = JSON.parse(readFileSync('evals/reviewer/suite.json', 'utf8'))
  const steps = suite.cases.find(c => c.id === 'RV-08').steps
  const load = () => {
    writeFileSync(join(dir, 'suite.json'), JSON.stringify(suite))
    return loadSuite(dir, ['RV-08'])
  }
  steps[1].fresh = false
  assert.throws(load, /fresh read-only/)
  steps[1].fresh = true
  steps[0].includeReview = true
  assert.throws(load, /Missing previous review/)
})
