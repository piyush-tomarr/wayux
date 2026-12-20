// Proves which versions really work, with the package as users install it: npm run compat
// Try other versions without editing this file: npm run compat -- node=20 typescript=5.0
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const SUPPORTED = {
  node: ['20.3.0', '20', '22', '24', '26'],
  bun: ['1.1', '1.2', '1.3', '1.4', 'latest'],
  deno: ['2.0', '2.4', 'latest'],
  workerd: ['latest'],
  typescript: ['5.0', '5.2', '5.4', '5.6', '5.8', '5.9', '6', 'latest'],
  zod: ['3.24', '3.25', '4.0', 'latest'],
  valibot: ['1.0', 'latest'],
  arktype: ['2.0', '2.1', 'latest'],
  ioredis: ['5', 'latest'],
}
const asked = process.argv.slice(2).map((arg) => arg.split('='))
const matrix = asked.length
  ? Object.fromEntries(asked.map(([k, v]) => [k, v.split(',')]))
  : SUPPORTED

const shell = process.platform === 'win32'
const run = (cwd, command, ...args) => {
  const { status, stdout, stderr, error } = spawnSync(command, args, {
    cwd,
    shell,
    encoding: 'utf8',
    // A check that hangs fails after 5 minutes instead of holding CI for hours.
    timeout: 300_000,
  })
  return {
    ok: status === 0,
    output: `${stdout ?? ''}${stderr ?? ''}${error?.message ?? ''}`.trim(),
  }
}

const root = mkdtempSync(join(tmpdir(), 'wayu-compat-'))
const packed = run('.', 'npm', 'pack', '--silent', '--pack-destination', root)
if (!packed.ok) throw new Error(packed.output)
const tarball = join(root, packed.output.split('\n').at(-1))

/** Makes a small project that uses the packed framework and `packages`. */
function project(name, ...packages) {
  const dir = join(root, name.replaceAll(/[^a-z0-9.]/g, '-'))
  mkdirSync(dir)
  cpSync('test/compat', dir, { recursive: true })
  writeFileSync(join(dir, 'package.json'), '{"private":true,"type":"module"}')
  const install = run(dir, 'npm', 'install', '--silent', '--no-audit', tarball, ...packages)
  if (!install.ok) throw new Error(install.output)
  return dir
}
const TSCONFIG = {
  compilerOptions: {
    target: 'ES2022',
    lib: ['ES2022', 'DOM', 'DOM.Iterable'],
    module: 'NodeNext',
    moduleResolution: 'NodeNext',
    strict: true,
    noEmit: true,
    skipLibCheck: false,
    types: [],
  },
  files: ['consumer.ts'],
}
const runtime =
  (tool, ...args) =>
  (version) => {
    const dir = project(`${tool}@${version}`, `${tool}@${version}`)
    const bin = resolve(dir, 'node_modules', '.bin', tool)
    return run(dir, bin, ...args, 'smoke.mjs')
  }
const library = (name, file) => (version) => {
  const dir = project(`${name}@${version}`, `${name}@${version}`)
  return run(dir, 'node', file, name)
}
const CHECKS = {
  node: runtime('node'),
  bun: runtime('bun'),
  deno: runtime('deno', 'run', '-A'),
  workerd(version) {
    const dir = project(`workerd@${version}`, `workerd@${version}`)
    return run(dir, 'node', 'worker.mjs')
  },
  typescript(version) {
    const dir = project(`typescript@${version}`, `typescript@${version}`)
    writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify(TSCONFIG))
    return run(dir, 'npx', 'tsc', '-p', '.')
  },
  zod: library('zod', 'schemas.mjs'),
  valibot: library('valibot', 'schemas.mjs'),
  arktype: library('arktype', 'schemas.mjs'),
  ioredis: library('ioredis', 'redis.mjs'),
}

let failed = 0
for (const [name, versions] of Object.entries(matrix)) {
  for (const version of versions) {
    let result
    try {
      result = CHECKS[name](version)
    } catch (error) {
      result = { ok: false, output: error.message }
    }
    const exact = result.ok && /^v?\d+\.\d+\.\d+$/.test(result.output) ? ` (${result.output})` : ''
    console.log(`${result.ok ? 'ok  ' : 'FAIL'} ${name} ${version}${exact}`)
    if (!result.ok)
      console.log(result.output.split('\n').slice(0, 8).join('\n').replaceAll(/^/gm, '       '))
    failed += result.ok ? 0 : 1
  }
}
rmSync(root, { recursive: true, force: true })
process.exit(failed ? 1 : 0)
