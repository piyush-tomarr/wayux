import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApp, defineModule, route, serve } from '../src/index.ts'

test('probes, metrics and lifecycle order', async () => {
  const log: string[] = []
  let healthy = true
  const part = (name: string) =>
    defineModule(name, {
      start: () => {
        log.push(`+${name}`)
      },
      stop: () => {
        log.push(`-${name}`)
      },
      ready: () => healthy,
      routes: [route.get(`/${name}/:id`, () => 1)],
    })
  const server = await serve(createApp({ modules: [part('a'), part('b')] }), {
    port: 0,
    hostname: '127.0.0.1',
    signals: false,
    admin: { port: 45991, hostname: '127.0.0.1' },
  })
  const admin = (p: string) => fetch(`http://127.0.0.1:45991${p}`)
  assert.equal((await fetch(`${server.url}/a/1`)).status, 200)
  await fetch(`${server.url}/a/2`)
  await fetch(`${server.url}/wp-login.php`)
  assert.equal((await admin('/livez')).status, 200)
  assert.equal((await admin('/readyz')).status, 200)
  healthy = false
  assert.equal((await admin('/readyz')).status, 503)
  const text = await (await admin('/metrics')).text()
  assert.match(text, /count\{method="GET",route="\/a\/:id",status="200"\} 2/)
  assert.match(text, /route="none",status="404"/)
  assert.equal((await fetch(`${server.url}/metrics`)).status, 404)
  await server.close()
  assert.deepEqual(log, ['+a', '+b', '-b', '-a'])
  const bad = defineModule('bad', {
    start: () => {
      throw new Error('no db')
    },
  })
  await assert.rejects(
    serve(createApp({ modules: [part('a'), bad] }), { port: 0, signals: false }),
    /no db/,
  )
  assert.deepEqual(log.slice(4), ['+a', '-a'])
})
