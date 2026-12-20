// Keeps the code easy to follow: layers, no import cycles, short files, short English comments.
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

// A folder may import from itself and from the folders before it.
const LAYERS = ['base', 'schema', 'http', 'events', 'app', 'client', 'runtime']
// These sit beside the layers and may only use the ones listed.
const ADAPTERS = { brokers: ['base', 'events'], extras: ['base', 'schema', 'http'] }
// The only source files that may import a package or a Node module.
const MAY_IMPORT_PACKAGES = [/^src\/runtime\/node\.ts$/, /^src\/brokers\//]

const MAX_FILE_LINES = 250
const MAX_COMMENT_LINES = 4
const MAX_COMMENT_WIDTH = 100
const TEXT = /\.(ts|mjs|json|md|ya?ml|sql|lua|sh)$/
const SKIP = /node_modules|\.git\/|dist\/|package-lock|\.local\.|benchmarks\/\.work/

const problems = []
const files = readdirSync('.', { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative('.', join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
  .filter((path) => TEXT.test(path) && !SKIP.test(path))
const sources = files.filter((path) => path.startsWith('src/'))
const imports = new Map()

const layerOf = (path) => path.split('/')[1]
const allowedFrom = (layer) => ADAPTERS[layer] ?? LAYERS.slice(0, LAYERS.indexOf(layer) + 1)

function checkImports(path, text) {
  const targets = []
  for (const [, name] of text.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)) {
    if (!name.startsWith('.')) {
      if (!MAY_IMPORT_PACKAGES.some((rule) => rule.test(path))) {
        problems.push(`${path}: may not import "${name}"`)
      }
      continue
    }
    const target = join(dirname(path), name).replaceAll('\\', '/')
    targets.push(target)
    const from = layerOf(path)
    const to = layerOf(target)
    if (path !== 'src/index.ts' && from !== to && !allowedFrom(from).includes(to)) {
      problems.push(`${path}: "${from}" may not import from "${to}"`)
    }
  }
  imports.set(path, targets)
}

function checkComments(path, lines) {
  let size = 0
  for (const [i, line] of lines.entries()) {
    const isComment = /^\s*(\/\/|\/?\*)/.test(line) && !/\*\/\s*\S/.test(line)
    size = isComment ? size + 1 : 0
    if (size === MAX_COMMENT_LINES + 1) problems.push(`${path}:${i + 1}: the comment is too long`)
    if (isComment && line.trim().length > MAX_COMMENT_WIDTH) {
      problems.push(`${path}:${i + 1}: the comment line is too wide`)
    }
  }
}

function findCycle(path, trail = []) {
  if (trail.includes(path)) return [...trail.slice(trail.indexOf(path)), path]
  for (const target of imports.get(path) ?? []) {
    const cycle = findCycle(target, [...trail, path])
    if (cycle) return cycle
  }
}

for (const path of files) {
  const text = readFileSync(path, 'utf8')
  const lines = text.split('\n')
  const foreign = lines.findIndex((line) => /[^\x20-\x7e\t\r]/.test(line))
  if (foreign >= 0) problems.push(`${path}:${foreign + 1}: use plain English text only`)
  if (/\.(ts|mjs)$/.test(path)) checkComments(path, lines)
  if (path.startsWith('src/') && lines.length > MAX_FILE_LINES) {
    problems.push(`${path}: ${lines.length} lines, the limit is ${MAX_FILE_LINES}`)
  }
}
for (const path of sources) checkImports(path, readFileSync(path, 'utf8'))
const cycle = sources.map((path) => findCycle(path)).find(Boolean)
if (cycle) problems.push(`import cycle: ${cycle.join(' -> ')}`)

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`structure: ${sources.length} source files in ${LAYERS.length} layers, no cycles`)
