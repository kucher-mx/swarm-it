import { chmodSync, lstatSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { replaceFile, withLock } from '../../src/plans/files.mjs'
import {
  instructionFile,
  managedBlock,
  mergeInstructions,
  preview,
  readProfileFile,
  runtime,
} from './codex.mjs'
import { publishRuntime, verifyRuntime } from '../../src/runtime.mjs'

function paths(home) {
  const root = join(home, '.swarm-it')
  if (lstatSync(root, { throwIfNoEntry: false })?.isSymbolicLink())
    throw Error('Unsafe runtime directory')
  return {
    lock: join(root, '.lock'),
    receipt: join(root, 'activation.json'),
    backup: join(root, 'backups', randomUUID() + '.json'),
  }
}

function loadReceipt(file) {
  const content = readProfileFile(file)
  return content === null ? null : JSON.parse(content)
}

function assertOwnership(target, content, receipt) {
  if (receipt && receipt.target !== target)
    throw Error('Active instructions changed. Check AGENTS.override.md.')
  if (managedBlock(content ?? '') !== (receipt?.block ?? null))
    throw Error('Managed block changed or missing. Review before writing.')
}

export function check(home) {
  const { target, action } = preview(home)
  const receipt = loadReceipt(paths(home).receipt)
  assertOwnership(target, readProfileFile(target), receipt)
  if (!receipt) return 'inactive'
  if (action !== 'unchanged') return 'update available'
  verifyRuntime(runtime(home))
  return 'active'
}

// Save the exact previous text before replacing anything. Null represents a missing file.
function writeProfile(target, original, next, backup) {
  const mode = lstatSync(target, { throwIfNoEntry: false })?.mode
  replaceFile(backup, JSON.stringify({ target, original, mode }))
  if (readProfileFile(target) !== original) throw Error('Instructions changed during update')
  if (next === null) unlinkSync(target)
  else {
    replaceFile(target, next)
    if (mode !== undefined) chmodSync(target, mode & 0o777)
  }
}

function removeBlock(original, receipt) {
  const { block, initial } = receipt
  // Preserve any new personal instructions on either side of the block.
  if (original === mergeInstructions(initial ?? '', block)) return initial
  return original.replace(block, '')
}

export function changeProfile(home, action) {
  if (!['enable', 'disable'].includes(action)) throw Error('Unknown profile action')
  const files = paths(home)
  return withLock(files.lock, () => {
    const target = instructionFile(home)
    const current = readProfileFile(target)
    const receipt = loadReceipt(files.receipt)
    assertOwnership(target, current, receipt)

    if (action === 'disable') {
      if (!receipt) return { status: 'inactive' }
      writeProfile(target, current, removeBlock(current, receipt), files.backup)
      unlinkSync(files.receipt)
      return { status: 'inactive', target, backup: files.backup }
    }

    const { block } = preview(home)
    publishRuntime(runtime(home))
    if (receipt?.block === block) return { status: 'active', target }
    const next = mergeInstructions(current ?? '', block)
    const initial = receipt ? receipt.initial : current
    writeProfile(target, current, next, files.backup)
    replaceFile(files.receipt, JSON.stringify({ target, block, initial }))
    return { status: 'active', target, backup: files.backup }
  })
}
