import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const index = read('evals/knowledge/threads.sql')
const select = read('adapters/codex/knowledge.sql')

function query(root, since, fixture = index, excluded = 'old-report,report,archive-copy') {
  const result = spawnSync('sqlite3', ['-bail', '-json', ':memory:'], {
    input: [
      fixture,
      `.parameter set :root '${root}'`,
      '.parameter set :project shop',
      `.parameter set :excluded '${excluded}'`,
      `.parameter set :since ${since}`,
      select,
    ].join('\n'),
    encoding: 'utf8',
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw Error(result.stderr)
  return JSON.parse(result.stdout || '[]')
}

const incomplete = {
  id: null,
  cwd: '/work/shop',
  archived: null,
  updated_at: null,
  project_id: null,
  coverage: 'UNKNOWN',
}

test('incomplete metadata cannot look like a quiet day or expose a thread ID', () => {
  const onlyMissing = index + "DELETE FROM threads WHERE id != 'missing';"
  assert.deepEqual(query('/work/shop', 100, onlyMissing), [incomplete])
  const noTime = onlyMissing + "UPDATE threads SET thread_source='user', updated_at=NULL;"
  assert.deepEqual(query('/work/shop', 100, noTime), [incomplete])
  assert.deepEqual(query('/work/portal', 100, noTime), [])
})

test('knowledge index returns only exact-root desktop work, including archived and boundary rows', () => {
  assert.deepEqual(query('/work/shop', 100), [
    { id: 'active', cwd: '/work/shop', archived: 0, updated_at: 101, project_id: 'shop', coverage: 'candidate' },
    { id: 'archive', cwd: '/work/shop', archived: 1, updated_at: 100, project_id: null, coverage: 'candidate' },
    incomplete,
  ])
  assert.deepEqual(query('/work/portal', 100).map(row => row.id), ['other'])
})

test('an empty window or unmatched root never widens the search', () => {
  assert.deepEqual(query('/work/shop', 102), [])
  assert.deepEqual(query('/work/shop', 100, index, ''), [])
  assert.deepEqual(query('/work/Shop', 100), [])
})

test('missing thread metadata fails instead of returning a quiet day', () => {
  assert.throws(() => query('/work/shop', 100, ''), /no such table/)
})
