#!/usr/bin/env node
import { codexHome, preview } from './codex.mjs'
import { changeProfile, check } from './profile.mjs'

function run([action, ...extra]) {
  if (extra.length || !['preview', 'status', 'sync', 'remove'].includes(action)) {
    throw Error('Usage: swarm-it codex preview|sync|status|remove|doctor')
  }
  const home = codexHome()
  if (action === 'preview') {
    const { target, action: change, bytes, block } = preview(home)
    console.log('Preview only. No files written.')
    console.log('Target:', target)
    console.log('Proposed change:', change)
    console.log('Projected file size:', bytes, 'bytes')
    console.log('\n' + block)
    return
  }
  if (action === 'status') {
    const status = check(home)
    console.log(status)
    if (status !== 'active') process.exitCode = 1
    return
  }
  console.log(changeProfile(home, action === 'sync' ? 'enable' : 'disable'))
}
try {
  run(process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
}
