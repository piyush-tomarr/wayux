// Fails when 1,000 routes cost the type checker more than the budget.
// It counts type instantiations, which do not change with the speed of the machine.
import { spawnSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'

const BUDGET = Number(process.env.TYPES_BUDGET ?? 0) || 900_000
const dir = 'node_modules/.types-budget'
const count = (n) => {
  const ids = [...Array(n).keys()]
  const source = `import { createApp, route, t } from '../../src/index.ts'
import { createClient } from '../../src/client/client.ts'
${ids.map((i) => `const r${i} = route.post('/r${i}/:id', { params: { id: t.int() }, body: { name: t.string(), n${i}: t.int() }, returns: { id: t.int(), n${i}: t.int() } }, (c) => ({ id: c.params.id, n${i}: c.body.n${i} }))`).join('\n')}
const app = createApp({ routes: [${ids.map((i) => `r${i}`)}] })
const api = createClient<typeof app>('http://x')
export async function go() {
${ids.map((i) => `  { const r = await api['POST /r${i}/:id']({ params: { id: 1 }, body: { name: 'a', n${i}: 1 } }); if (r.data) { const x: number = r.data.n${i} } }`).join('\n')}
}
`
  writeFileSync(`${dir}/types.ts`, source)
  writeFileSync(
    `${dir}/tsconfig.json`,
    JSON.stringify({
      extends: '../../tsconfig.json',
      compilerOptions: { paths: {} },
      include: ['types.ts'],
    }),
  )
  const run = spawnSync('npx', ['tsc', '-p', dir, '--extendedDiagnostics'], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
  })
  const found = /Instantiations:\s+(\d+)/.exec(run.stdout)
  if (run.status !== 0 || !found) {
    console.error(run.stdout.slice(0, 2000), run.stderr)
    process.exit(1)
  }
  return Number(found[1])
}

mkdirSync(dir, { recursive: true })
const [small, large] = [count(100), count(1000)]
rmSync(dir, { recursive: true, force: true })
const growth = large / small
console.log(
  `types: ${large.toLocaleString('en')} instantiations for 1,000 routes (budget ${BUDGET.toLocaleString('en')}), ${growth.toFixed(1)}x the cost of 100 routes`,
)
if (large > BUDGET) {
  console.error('Over budget.')
  process.exit(1)
}
if (growth > 12) {
  console.error('The cost no longer grows in a straight line: one route depends on the others.')
  process.exit(1)
}
