import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { codexBinary } from './binary.mjs'
import { codexHome } from './codex.mjs'
import { check } from './profile.mjs'
import { repository } from '../../src/plans/context.mjs'

function diagnose(name, probe) {
  try {
    console.log(name, probe())
  } catch (error) {
    console.error(name, error.message)
    process.exitCode = 1
  }
}

const run = (binary, args) =>
  execFileSync(binary, args, {
    encoding: 'utf8',
    timeout: 15000,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()

// Exercise the local sandbox without a model, user files or persistent grants.
function sandboxProbe() {
  const root = mkdtempSync(join(homedir(), '.swarm-it-probe-'))
  try {
    const allowed = join(root, 'allowed')
    mkdirSync(allowed)
    const probe = `
      const { writeFileSync } = require('node:fs')
      writeFileSync(process.argv[1], 'test')
      try {
        writeFileSync(process.argv[2], 'test')
      } catch (error) {
        if (['EACCES', 'EPERM'].includes(error.code)) process.exit(0)
        throw error
      }
      throw Error('Sibling directory was writable')
    `
    run(codexBinary(), [
      'sandbox',
      '-c',
      'sandbox_mode="workspace-write"',
      '-c',
      'sandbox_workspace_write.writable_roots=' + JSON.stringify([allowed]),
      '--',
      process.execPath,
      '-e',
      probe,
      join(allowed, 'ok'),
      join(root, 'denied'),
    ])
    return 'isolated write succeeded, sibling write denied'
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

diagnose('Node', () => {
  if (Number(process.versions.node.split('.')[0]) < 22) throw Error('Requires Node 22+')
  return process.version + ' ' + process.execPath
})
diagnose('Git', () => run('git', ['--version']))
diagnose('Codex', () => run(codexBinary(), ['--version']) + ' ' + codexBinary())
diagnose('Profile', () => {
  const status = check(codexHome())
  if (status !== 'active') process.exitCode = 1
  return status + ' ' + codexHome()
})
diagnose('Context', () => {
  const { project, ref, binding } = repository()
  return [project, ref, binding].join(' ')
})
diagnose('Sandbox', sandboxProbe)
