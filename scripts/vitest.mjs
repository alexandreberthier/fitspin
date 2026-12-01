// Starts Vitest with a normalised working directory.
// On Windows, VS Code may open terminals with a lowercase drive letter ("c:\..."),
// which makes Vitest load itself twice and fail with
// "Cannot read properties of undefined (reading 'config')".
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase())
const cli = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url))
  .replace(/^[a-z]:/, (drive) => drive.toUpperCase())

const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
})
process.exit(result.status ?? 1)
