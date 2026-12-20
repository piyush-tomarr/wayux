import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cors, createApp, route, t } from '../src/index.ts'
import { http } from './support/http.ts'

test('replies: undeclared fields never leave, wrong shapes become a plain 500', async () => {
  const seen: unknown[] = []
  const Public = t.object({ id: t.int() })
  const app = createApp({
    onError: (e) => seen.push(e),
    routes: [
      route.get('/ok', { returns: t.array(Public) }, () => [{ id: 1, password: 'secret' }]),
      route.get('/bad', { returns: Public }, () => ({ id: 1.5 })),
      route.get('/boom', () => {
        throw new Error('db password is 123')
      }),
      route.get('/none', () => {}),
    ],
  })
  assert.equal(await (await http(app, '/ok')).text(), '[{"id":1}]')
  for (const path of ['/bad', '/boom']) {
    const r = await http(app, path)
    assert.equal(r.status, 500)
    assert.deepEqual(await r.json(), {
      type: 'about:blank',
      title: 'Internal Server Error',
      status: 500,
      code: 'internal',
      detail: 'Something went wrong',
    })
  }
  assert.equal(seen.length, 2)
  assert.equal((await http(app, '/none')).status, 204)
})

test('cookies add up and headers survive errors', async () => {
  const app = createApp({
    routes: [
      route.get('/', { errors: { gone: 410 } }, (c) => {
        c.set('set-cookie', 'a=1')
        c.set('Set-Cookie', 'b=2')
        c.set('content-type', 'image/png')
        throw c.fail('gone', 'bye')
      }),
    ],
  })
  const r = await http(app, '/')
  assert.deepEqual(r.headers.getSetCookie(), ['a=1', 'b=2'])
  assert.equal(r.headers.get('content-type'), 'application/problem+json')
  assert.deepEqual(await r.json(), {
    type: 'about:blank',
    title: 'Gone',
    status: 410,
    code: 'gone',
    detail: 'bye',
  })
})

test('cors covers preflight, errors and unknown origins', async () => {
  const app = createApp({
    use: [cors({ origin: ['https://a.com'] })],
    routes: [route.get('/', () => 1)],
  })
  const pre = await http(app, '/', {
    method: 'OPTIONS',
    headers: { origin: 'https://a.com', 'access-control-request-method': 'GET' },
  })
  assert.equal(pre.status, 204)
  assert.equal(pre.headers.get('access-control-allow-origin'), 'https://a.com')
  assert.equal(
    (await http(app, '/nope', { headers: { origin: 'https://a.com' } })).headers.get(
      'access-control-allow-origin',
    ),
    'https://a.com',
  )
  const other = await http(app, '/', { headers: { origin: 'https://evil.com' } })
  assert.equal(other.headers.get('access-control-allow-origin'), null)
  assert.equal(other.headers.get('vary'), 'Origin')
})
