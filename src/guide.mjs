import { fileURLToPath } from 'node:url'
import { planningGuide, shellPath } from './runtime.mjs'

const cli = fileURLToPath(new URL('../swarm-it', import.meta.url))
process.stdout.write(planningGuide(shellPath(cli) + ' plan'))
