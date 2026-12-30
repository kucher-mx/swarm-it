import { randomUUID } from 'node:crypto'
import { mkdirSync, renameSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

// Readers see either the old document or its complete replacement.
export function replaceFile(file, data) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const tmp = file + '.' + randomUUID()
  try {
    writeFileSync(tmp, data, { flag: 'wx', mode: 0o600 })
    renameSync(tmp, file)
  } finally {
    rmSync(tmp, { force: true })
  }
}

// Fail fast on contention. A stale writer must re-read before retrying.
export function withLock(lock, update) {
  mkdirSync(dirname(lock), { recursive: true, mode: 0o700 })
  try {
    mkdirSync(lock)
  } catch (error) {
    if (error.code === 'EEXIST') throw Error('Plan locked by another writer: ' + lock)
    throw error
  }
  try {
    return update()
  } finally {
    rmdirSync(lock)
  }
}
