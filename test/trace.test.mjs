import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluate } from '../src/eval/report.mjs'

const thread = '12345678-1234-1234-1234-123456789012'
const file = 'docs/sample.md'
const read = {
  type: 'command_execution',
  id: 'a',
  command: "/bin/zsh -lc 'cat docs/sample.md'",
  exit_code: 0,
  status: 'completed',
  aggregated_output: 'hello',
}
function trace(...items) {
  return [
    { type: 'thread.started', thread_id: thread },
    { type: 'turn.started' },
    ...items.map(item => ({ type: 'item.completed', item })),
    {
      type: 'item.completed',
      item: { type: 'agent_message', phase: 'final_answer', text: 'I read docs/sample.md' },
    },
    { type: 'turn.completed' },
  ]
    .map(event => JSON.stringify(event))
    .join('\n')
}
function status(raw, expected = [], previous) {
  return evaluate(raw, { mode: 'routing', before: { [file]: 'hello' }, expected }, previous).status
}

const routes = [
  ['verified output', trace(read), [file], 'PASS'],
  [
    'non-login shell',
    trace({ ...read, command: "/bin/zsh -c 'cat docs/sample.md'" }),
    [file],
    'PASS',
  ],
  ['self-report is not a read', trace(), [file], 'FAIL'],
  ['no reads on a complete turn', trace(), [], 'PASS'],
  ['unnecessary read', trace(read), [], 'FAIL'],
  ['duplicate read', trace(read, { ...read, id: 'b' }), [file], 'FAIL'],
]
for (const [name, raw, expected, result] of routes) {
  test(name, () => assert.equal(status(raw, expected), result))
}

const incomplete = {
  failed: trace({ ...read, exit_code: 1 }),
  unsupported: trace({ ...read, command: 'head docs/sample.md' }),
  chained: trace({ ...read, command: "/bin/zsh -c 'cat docs/sample.md && echo hello'" }),
  traversal: trace({ ...read, command: "/bin/zsh -c 'cat ../docs/sample.md'" }),
  partial: trace({ ...read, aggregated_output: 'he' }),
  incomplete: trace().split('\n').slice(0, -1).join('\n'),
  malformed: 'not json',
  tool: trace({ type: 'mcp_tool_call' }),
  missing: trace({ ...read, command: 'cat docs/missing.md' }),
  'exec without command evidence': trace({ type: 'tool_call', tool: 'exec' }),
}
for (const [name, raw] of Object.entries(incomplete)) {
  test(name, () => assert.equal(status(raw), 'UNKNOWN'))
}
test('wrong thread', () => assert.equal(status(trace(), [], 'different'), 'UNKNOWN'))
test('a fresh turn cannot reuse the original thread', () => {
  assert.equal(
    evaluate(trace(), { mode: 'routing', fresh: true, expected: [] }, thread).status,
    'UNKNOWN',
  )
})
