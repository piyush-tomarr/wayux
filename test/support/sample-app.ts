import { createApp, group, route, t } from '../../src/index.ts'
import { quiet } from './http.ts'

/** One app that uses most features. `closed` counts streams that ended. */
export const createSample = () => {
  let closed = 0
  const app = createApp({
    ...quiet,
    docs: { title: 'Test', version: '1' },
    bodyLimit: 1000,
    routes: [
      group('/v1', [
        route.get('/', () => 'index'),
        route.get(
          '/users/:id',
          { params: { id: t.int() }, returns: { id: t.int() }, errors: { not_found: 404 } },
          (c) => {
            if (c.params.id > 9) throw c.fail('not_found')
            return { id: c.params.id }
          },
        ),
        route.post('/echo', { body: { text: t.string() } }, (c) => {
          c.status = 201
          return c.body
        }),
        route.get('/count/:n', { params: { n: t.int() } }, async function* (c) {
          try {
            for (let i = 0; i < c.params.n; i++) {
              yield { i }
              await new Promise((r) => setTimeout(r, 1))
            }
          } finally {
            closed++
          }
        }),
        route.get('/break', async function* () {
          yield 'a'
          throw new Error('x')
        }),
        route.get('/raw', (c) => new Response(`${c.req.method} ${new URL(c.req.url).pathname}`)),
      ]),
    ],
  })
  return { app, closed: () => closed }
}
