// A guide can list paths for every skill. Require the file contents as evidence.
export function observedRead(commands, files, path) {
  const content = files[path]?.trim()
  if (!content) throw Error('Missing guide fixture: ' + path)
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

// Count punctuation in the final answer only. Semantic quality needs human review.
export function responseFailures(answer, { questions, answerPattern, answer: terms = [] }) {
  const failures = terms
    .filter(term => !answer.includes(term))
    .map(term => 'Missing in response: ' + term)
  if (questions !== undefined && (answer.match(/[?？]/gu) ?? []).length !== questions)
    failures.push('Expected question marks: ' + questions)
  if (answerPattern && !new RegExp(answerPattern, 'iu').test(answer))
    failures.push('Response did not match: ' + answerPattern)
  return failures
}
