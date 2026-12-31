import { fileURLToPath } from 'node:url'
import { fullGuide, shellPath } from './runtime.mjs'

const cli = fileURLToPath(new URL('../swarm-it', import.meta.url))
process.stdout.write(fullGuide(shellPath(cli) + ' plan'))
