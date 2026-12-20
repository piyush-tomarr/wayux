// Time the framework itself needs per request, without a network. Lower is better.
//   npm run build && node benchmarks/overhead.mjs
import { createApp, route, t } from '../dist/index.js'

const ROUNDS = 8
const CALLS = 150_000
const User = t.object({ id: t.int(), name: t.string() })
const NewUser = { name: t.string(), age: t.int(), tags: t.array(t.string()) }

const app = createApp({
  routes: [
    route.get('/', () => 'hi'),
    route.get(
      '/users/:id',
      { params: { id: t.int() }, query: { name: t.string() }, returns: User },
      (c) => ({ id: c.params.id, name: c.query.name }),
    ),
    route.post('/users', { body: NewUser, returns: User }, (c) => ({
      id: c.body.age,
      name: c.body.name,
    })),
  ],
})

const json = new TextEncoder().encode('{"name":"Somchai","age":30,"tags":["a","b","c"]}')
const source = (method, target) => ({
  method,
  target,
  header: (name) => (name === 'content-type' ? 'application/json' : null),
  bytes: async () => json,
})

for (const request of [source('GET', '/'), source('GET', '/users/7?name=a'), source('POST', '/users')]) {
  let best = Number.POSITIVE_INFINITY
  for (let round = 0; round < ROUNDS; round++) {
    const start = performance.now()
    for (let i = 0; i < CALLS; i++) {
      const reply = app.handle(request)
      if (reply instanceof Promise) await reply
    }
    best = Math.min(best, (performance.now() - start) / CALLS)
  }
  console.log(`${request.method} ${request.target}: ${(best * 1000).toFixed(2)} microseconds`)
}
