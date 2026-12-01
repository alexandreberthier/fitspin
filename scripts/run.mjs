// Starts Vite or Vitest with a normalised working directory.
//
// On Windows, VS Code may open terminals with a lowercase drive letter ("c:\...")
// while file-system events report "C:\...". Vite and Vitest then treat the same
// file as two different modules:
// - Vitest loads itself twice and fails ("Cannot read properties of undefined").
// - Vite's dev server misses file changes and keeps serving outdated code.
// Usage: node scripts/run.mjs <vite|vitest> [args...]
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const BINARIES = {
  vite: '../node_modules/vite/bin/vite.js',
  vitest: '../node_modules/vitest/vitest.mjs',
}

const upperDrive = (path) => path.replace(/^[a-z]:/, (drive) => drive.toUpperCase())

const [tool, ...args] = process.argv.slice(2)
const relative = BINARIES[tool]
if (!relative) {
  console.error(`Unknown tool "${tool}". Use one of: ${Object.keys(BINARIES).join(', ')}`)
  process.exit(1)
}

const result = spawnSync(process.execPath, [upperDrive(fileURLToPath(new URL(relative, import.meta.url))), ...args], {
  cwd: upperDrive(process.cwd()),
  stdio: 'inherit',
})
process.exit(result.status ?? 1)
