import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inspect, grade } from '../src/trace.mjs'
const cwd = mkdtempSync(join(tmpdir(), 'trace-test-'))
after(() => rmSync(cwd, { recursive: true, force: true }))
mkdirSync(join(cwd, 'docs'))
const file = 'docs/sample.md'
writeFileSync(join(cwd, file), 'hello')
const id = '12345678-1234-1234-1234-123456789012'
const read = {
  type: 'command_execution',
  id: 'a',
  command: "/bin/zsh -lc 'cat docs/sample.md'",
  exit_code: 0,
  status: 'completed',
  aggregated_output: 'hello',
}
const trace = (...items) =>
  [
    { type: 'thread.started', thread_id: id },
    { type: 'turn.started' },
    ...items.map(item => ({ type: 'item.completed', item })),
    {
      type: 'item.completed',
      item: { type: 'agent_message', phase: 'final_answer', text: 'I read docs/sample.md' },
    },
    { type: 'turn.completed' },
  ]
    .map(x => JSON.stringify(x))
    .join('\n')
test('verify successful output', () =>
  assert.equal(grade(inspect(trace(read), cwd, id), [file]), 'PASS'))
test('self-report is not a read', () => assert.equal(grade(inspect(trace(), cwd), [file]), 'FAIL'))
test('no reads on a complete turn', () => assert.equal(grade(inspect(trace(), cwd), []), 'PASS'))
test('unnecessary read', () => assert.equal(grade(inspect(trace(read), cwd), []), 'FAIL'))
test('duplicate read', () =>
  assert.equal(grade(inspect(trace(read, { ...read, id: 'b' }), cwd), [file]), 'FAIL'))
test('wrong thread', () => assert.equal(grade(inspect(trace(), cwd, 'different'), []), 'UNKNOWN'))
for (const [name, raw] of Object.entries({
  failed: trace({ ...read, exit_code: 1 }),
  unsupported: trace({ ...read, command: 'head docs/sample.md' }),
  partial: trace({ ...read, aggregated_output: 'he' }),
  incomplete: trace().split('\n').slice(0, -1).join('\n'),
  malformed: 'not json',
  tool: trace({ type: 'mcp_tool_call' }),
  missing: trace({ ...read, command: 'cat docs/missing.md' }),
}))
  test(name, () => assert.equal(grade(inspect(raw, cwd), []), 'UNKNOWN'))
test('exec without command evidence', () =>
  assert.equal(grade(inspect(trace({ type: 'tool_call', tool: 'exec' }), cwd), []), 'UNKNOWN'))
