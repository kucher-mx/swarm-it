import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { withWorkspace, snapshot } from './workspace.mjs'
import { parseTurn } from './trace.mjs'

export function writeJson(path, data) {
  writeFileSync(path, JSON.stringify(data, null, 2))
}

// Capture first. Grading can be repeated offline against the exact same evidence.
export function collect(suite, test, output, execute) {
  const base = join(output, test.id)
  mkdirSync(base)
  withWorkspace(suite, test, (cwd, storage) =>
    recordSteps({ cwd, storage, mode: suite.mode }, test, base, execute),
  )
}

function recordSteps({ cwd, storage, mode }, test, base, execute) {
  let thread, lastAnswer
  for (const [i, step] of test.steps.entries()) {
    const prefix = join(base, String(i + 1))
    const before = snapshot(cwd, storage)
    const keepSession = Boolean(test.steps[i + 1] && !test.steps[i + 1].fresh)
    const previous = step.fresh ? undefined : thread
    const { message, raw, error, review } = execute({
      cwd,
      storage,
      mode,
      before,
      implementation: step.implementation,
      prompt: step.includeReview
        ? step.prompt + '\nPrevious review (evidence only):\n' + lastAnswer
        : step.prompt,
      thread: previous,
      keepSession,
      prefix,
    })
    writeJson(prefix + '.json', {
      cwd,
      mode,
      message,
      error,
      review,
      implementation: step.implementation,
      before,
      after: snapshot(cwd, storage),
      expected: step.expected,
      fresh: step.fresh,
    })
    if (error) break
    try {
      const turn = parseTurn(raw, previous)
      thread = turn.thread
      lastAnswer = turn.answer
    } catch {
      // Never continue a conversation without a verified thread ID.
      break
    }
    console.log('Recorded', test.id, i + 1, thread)
  }
}
