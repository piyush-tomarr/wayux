// The one command that decides whether work is done: npm run verify
import { spawnSync } from 'node:child_process'

if (!process.env.REDIS_URL) {
  console.error(
    'Set REDIS_URL first, or the Redis tests are skipped.\n  docker compose -f compose.dev.yaml up -d --wait\n  REDIS_URL=redis://127.0.0.1:6379 npm run verify',
  )
  process.exit(1)
}
const steps = [
  ['style and structure', 'npm', ['run', 'lint']],
  ['types and tests on Node', 'npm', ['test']],
  ['tests on Bun', 'bun', ['test']],
  ['type cost', 'node', ['scripts/types-budget.mjs']],
  ['build', 'npm', ['run', 'build']],
]
for (const [name, command, args] of steps) {
  const run = spawnSync(command, args, { encoding: 'utf8', shell: process.platform === 'win32' })
  const output = `${run.stdout ?? ''}${run.stderr ?? ''}${run.error?.message ?? ''}`
  if (run.status !== 0) {
    console.error(`FAILED: ${name}\n${output.slice(-6000)}`)
    process.exit(1)
  }
  // Node prints "# skipped 2", Bun prints "2 skip".
  const skipped = /# skipped ([1-9]\d*)/.exec(output) ?? /^\s*([1-9]\d*) skip/m.exec(output)
  if (skipped) {
    console.error(`FAILED: ${name}: ${skipped[1]} tests were skipped`)
    process.exit(1)
  }
  console.log(`ok: ${name}`)
}
console.log('VERIFIED')
