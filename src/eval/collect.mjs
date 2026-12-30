import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { workspace, snapshot } from './workspace.mjs'
import { parseTurn } from './trace.mjs'
import { runTurn } from './codex.mjs'

export function writeJson(path, data) {
  writeFileSync(path, JSON.stringify(data, null, 2))
}

// Capture first. Grading can be repeated offline against the exact same evidence.
export function collect(suite, test, output, execute = runTurn) {
  const base = join(output, test.id)
  mkdirSync(base)
  const cwd = workspace(suite, test)
  const { mode } = suite
  let thread
  for (const [i, step] of test.steps.entries()) {
    const prefix = join(base, String(i + 1))
    const before = snapshot(cwd)
    const keepSession = Boolean(test.steps[i + 1] && !test.steps[i + 1].fresh)
    const previous = step.fresh ? undefined : thread
    const { message, raw, error } = execute({
      cwd,
      mode,
      prompt: step.prompt,
      thread: previous,
      keepSession,
      prefix,
    })
    writeJson(prefix + '.json', {
      cwd,
      mode,
      message,
      error,
      before,
      after: snapshot(cwd),
      expected: step.expected,
      fresh: step.fresh,
    })
    if (error) break
    try {
      thread = parseTurn(raw, previous).thread
    } catch {
      // Never continue a conversation without a verified thread ID.
      break
    }
    console.log('Recorded', test.id, i + 1, thread)
  }
}
