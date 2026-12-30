import { accessSync, constants } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

function executable(path) {
  try {
    accessSync(path, constants.X_OK)
    return true
  } catch {
    return false
  }
}

// Desktop ships a private executable even when the shell has no codex command.
export function codexBinary() {
  if (process.platform !== 'darwin') return 'codex'
  const bundle =
    'Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex'
  return [join('/', bundle), join(homedir(), bundle)].find(executable) ?? 'codex'
}
