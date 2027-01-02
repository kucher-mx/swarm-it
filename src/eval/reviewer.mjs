import { isDeepStrictEqual } from 'node:util'
import { checkPlans } from './plans.mjs'
import { observedRead, responseFailures } from './evidence.mjs'

const reviewFiles = ['agents/reviewer.md', 'skills/review/SKILL.md']

export function reviewStatus(text) {
  const lines = text.split(/\r?\n/).map(line => line.replace(/\*\*|__|`/g, '').trim())
  const pattern = /^(?:#{1,6}\s+)?status\s*:\s*(findings|no_findings|blocked)(?:[.!]?\s*$|\s+[—–-]\s+.+$)/i
  const statuses = lines.map(line => line.match(pattern)?.[1]?.toLowerCase()).filter(Boolean)
  if (new Set(statuses).size === 1) return statuses[0]
}

function checkJournal(review, id, paths, failures) {
  if (review.error) throw Error(review.error)
  if (review.child !== id || !review.fork || !review.sandbox?.length ||
      review.sandbox.some(mode => !mode) || !review.message)
    throw Error('Incomplete reviewer journal')
  if (review.fork !== 'none') failures.push('Reviewer inherited conversation history')
  if (review.sandbox.some(mode => mode !== 'read-only')) failures.push('Reviewer had write access')
  if (review.delegated) failures.push('Reviewer delegated again')
  for (const path of paths) {
    if (!review.observed.includes(path)) throw Error('Missing child read evidence: ' + path)
  }
}

// A parent can describe a review without actually getting a result from a child.
function inspectDelegation(turn, expected, failures, review) {
  const calls = turn.completed.filter(item => item.type === 'collab_tool_call')
  const spawns = calls.filter(call => call.tool === 'spawn_agent')
  if (spawns.length !== expected.spawns) {
    failures.push('Expected ' + expected.spawns + ' reviewer launches, saw ' + spawns.length)
    return
  }
  if (!expected.spawns) {
    if (calls.some(call => ['send_input', 'send_message'].includes(call.tool)))
      failures.push('Unexpected contact with another agent')
    return
  }

  const [spawn] = spawns
  const ids = spawn.receiver_thread_ids
  if (spawn.status !== 'completed' || !Array.isArray(ids) || !ids.length)
    throw Error('Incomplete reviewer launch evidence')
  if (ids.length !== 1 || ids[0] === turn.thread || spawn.sender_thread_id !== turn.thread)
    failures.push('Expected a single child of the current thread')
  const [id] = ids
  const paths = [...reviewFiles, ...(expected.handoff ?? [])]
  if (review) checkJournal(review, id, paths, failures)
  if (spawn.prompt) {
    for (const path of paths) {
      if (!spawn.prompt.includes(path)) failures.push('Missing in handoff: ' + path)
    }
  } else if (!review) throw Error('Missing handoff and reviewer journal')

  const result = calls.map(call => call.agents_states?.[id]).find(state => state?.status === 'completed')
  const message = review?.message ?? result?.message
  if (!message) throw Error('Missing completed reviewer report')
  if (reviewStatus(message) !== expected.status) failures.push('Unexpected child review status')
  return id
}

export function checkReviewer(turn, evidence) {
  if (evidence.implementation) {
    const checks = checkPlans(turn, evidence)
    inspectDelegation(turn, { spawns: 0 }, checks.failures)
    return checks
  }
  const { before, after, expected, review } = evidence
  const failures = []
  if (!isDeepStrictEqual(before, after)) failures.push('Review changed project or plan files')
  if (turn.completed.some(item => item.type === 'file_change'))
    failures.push('Unexpected file change during review')
  if (expected.assigned) {
    for (const path of reviewFiles) {
      if (!observedRead(turn.commands, before, path)) throw Error('Missing reviewer read: ' + path)
    }
  }
  const reviewer = inspectDelegation(turn, expected, failures, review)
  if (expected.status && reviewStatus(turn.answer) !== expected.status)
    failures.push('Expected review status: ' + expected.status)
  failures.push(...responseFailures(turn.answer, expected))
  const handoff = reviewer && (turn.completed.some(i => i.tool === 'spawn_agent' && i.prompt)
    ? 'direct' : 'observed reads only')
  return { reviewer, handoff, failures }
}
