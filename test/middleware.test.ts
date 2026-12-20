import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApp, middleware, route } from '../src/index.ts'
import { http, quiet } from './support/http.ts'

test('middleware: order, once each, sync and async, early stop, after hooks on errors', async () => {
  const log: string[] = []
  const a = middleware(() => {
    log.push('a')
    return { a: 1 }
  })
  const b = middleware({ use: [a] }, async (c) => {
    log.push('b')
    c.after((r) => {
      r.headers['x-b'] = String(r.status)
    })
    return { b: c.a + 1 }
  })
  const stop = middleware(() => new Response('stopped', { status: 418, headers: { 'x-s': '1' } }))
  const app = createApp({
    ...quiet,
    routes: [
      route.with(b, a).get('/sum', (c) => ({ sum: c.a + c.b })),
      route.with(b).get('/boom', () => {
        throw new Error('x')
      }),
      route.with(b, stop).get('/stop', () => 'never'),
      route.with(middleware(() => ({ params: 1 }))).get('/clash', () => 1),
      route
        .with(
          middleware((c) => {
            c.after(() => {
              throw new Error('hook')
            })
          }),
        )
        .get('/hook', () => 1),
    ],
  })
  assert.deepEqual(await (await http(app, '/sum')).json(), { sum: 3 })
  assert.deepEqual(log, ['a', 'b'])
  assert.equal((await http(app, '/boom')).headers.get('x-b'), '500')
  const stopped = await http(app, '/stop')
  assert.equal(await stopped.text(), 'stopped')
  assert.equal(stopped.headers.get('x-b'), '418')
  assert.equal(stopped.headers.get('x-s'), '1')
  assert.equal((await http(app, '/clash')).status, 500)
  assert.equal((await http(app, '/hook')).status, 500)
})
