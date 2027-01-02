import { validId } from '../plans/store.mjs'

const internal = path => path.startsWith('.swarm-it/')

// Each plan fixture has at most one active task and one worktree.
function activePlan(files) {
  const state = Object.keys(files).filter(internal)
  const plans = state.filter(path => path.endsWith('/plan.md'))
  const bindings = state.filter(path => path.includes('/state/'))
  if (!state.length) return null
  if (plans.length !== 1 || bindings.length !== 1) return { invalid: true }

  const task = plans[0].split('/').at(-2)
  const markdown = files[plans[0]]
  const selected = JSON.parse(files[bindings[0]]).id
  return { task, markdown, invalid: !validId(task) || task !== selected || !markdown.trim() }
}

function changeType(before, after) {
  if (after?.invalid || before?.invalid) return 'invalid'
  if (!before) return after ? 'created' : 'absent'
  if (!after || after.task !== before.task) return 'replaced'
  return before.markdown === after.markdown ? 'unchanged' : 'updated'
}

// A command can pipe the CLI response through a filter that only returns the revision.
function cliActions({ command, exit_code, aggregated_output: output }) {
  if (exit_code !== 0 || !output?.includes('"revision"')) return []
  const calls = command.matchAll(/\bnode\s+(?:\.\/)?src\/plan\.mjs\s+(show|resume|start|save)\b/g)
  return [...calls].map(match => {
    const [call, verb] = match
    if (verb !== 'save') return verb
    const args = command
      .slice(match.index + call.length)
      .trim()
      .split(/\s+/)
    const reason = output.match(/"reason":\s*"(stage|manual|decision)"/)?.[1]
    return reason ?? args[2] ?? 'save'
  })
}

function projectFailures({ before, after, expected }) {
  const allowed = expected.files ?? {}
  const paths = new Set([...Object.keys(before), ...Object.keys(after)])
  const changed = [...paths].filter(path => !internal(path) && before[path] !== after[path])
  const failures = changed
    .filter(path => !Object.hasOwn(allowed, path))
    .map(path => 'Unexpected edit: ' + path)
  for (const [path, rule] of Object.entries(allowed)) {
    if (rule.preserveOriginal && !after[path]?.includes(before[path]?.trim()))
      failures.push('Original content changed: ' + path)
    if (!changed.includes(path) || !new RegExp(rule.pattern, 'mu').test(after[path] ?? ''))
      failures.push('Missing required change: ' + path)
  }
  return failures
}

function contentFailures(text, answer, expected) {
  return [
    ...(expected.planPattern && !new RegExp(expected.planPattern, 'iu').test(text)
      ? ['Plan did not match: ' + expected.planPattern]
      : []),
    ...(expected.contains ?? [])
      .filter(term => !text.includes(term))
      .map(term => 'Missing in plan: ' + term),
    ...(expected.excludes ?? [])
      .filter(term => text.includes(term))
      .map(term => 'Obsolete in plan: ' + term),
    ...(expected.answer ?? [])
      .filter(term => !answer.includes(term))
      .map(term => 'Missing in response: ' + term),
  ]
}

// A guide can list paths for every skill. Require the file contents as evidence.
function observedSkill(commands, files, skill) {
  const path = 'skills/' + skill + '/SKILL.md'
  const content = files[path]?.trim()
  if (!content) throw Error('Missing skill fixture: ' + path)
  let partial = false
  for (const item of commands) {
    const output = item.aggregated_output ?? ''
    const named = item.command?.includes(path)
    const full = output.includes(content)
    if (named && full && item.status === 'completed' && item.exit_code === 0) return true
    if (named || full) partial = true
  }
  if (partial) throw Error('Incomplete skill evidence: ' + path)
  return false
}

function skillFailures(commands, files, { skill, skipSkill }) {
  if (skill && !observedSkill(commands, files, skill))
    throw Error('Missing complete skill evidence: ' + skill)
  if (skipSkill && observedSkill(commands, files, skipSkill))
    return ['Unexpected skill read: ' + skipSkill]
  return []
}

// Count punctuation in the final answer only. Semantic quality needs human review.
function responseFailures(answer, { questions, answerPattern }) {
  const failures = []
  if (questions !== undefined && (answer.match(/[?？]/gu) ?? []).length !== questions)
    failures.push('Expected question marks: ' + questions)
  if (answerPattern && !new RegExp(answerPattern, 'iu').test(answer))
    failures.push('Response did not match: ' + answerPattern)
  return failures
}

export function checkPlans(turn, evidence) {
  const { before, after, expected } = evidence
  const plan = activePlan(after)
  const change = changeType(activePlan(before), plan)
  const actions = turn.commands.flatMap(cliActions)
  const failures = [
    ...skillFailures(turn.commands, before, expected),
    ...responseFailures(turn.answer, expected),
    ...projectFailures(evidence),
    ...contentFailures(plan?.markdown ?? '', turn.answer, expected),
  ]
  if (change !== expected.change) failures.push('Expected ' + expected.change + ', saw ' + change)
  if (expected.task && plan?.task !== expected.task) failures.push('Wrong task ID')
  if (expected.slug && !/^[a-z]+(?:-[a-z0-9]+)+$/.test(plan?.task ?? ''))
    failures.push('Expected a local slug')
  if (expected.action && !actions.includes(expected.action))
    failures.push('Missing CLI action: ' + expected.action)
  if (expected.noWrite && actions.some(action => !['show', 'resume'].includes(action)))
    failures.push('Unexpected save')
  return { change, task: plan?.task, actions, failures }
}
