// Vitest loads itself twice, and finds no tests, when a Windows terminal reports its folder with a
// lowercase drive letter (VS Code often does). Run it from the same folder with an uppercase one.
import { spawnSync } from 'node:child_process'

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase())
const { status } = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...process.argv.slice(2)], { cwd, stdio: 'inherit' })
process.exit(status ?? 1)
