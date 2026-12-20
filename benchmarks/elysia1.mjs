import { Elysia, t } from 'elysia'
const isBun = typeof Bun !== 'undefined'
const opts = isBun ? {} : { adapter: (await import('@elysiajs/node')).node() }
const User = t.Object({ id: t.Integer(), name: t.String() })
new Elysia(opts)
  .get('/', () => 'hi')
  .get('/users/:id', ({ params, query }) => ({ id: params.id, name: query.name }), { params: t.Object({ id: t.Integer() }), query: t.Object({ name: t.String() }), response: User })
  .post('/users', ({ body }) => ({ id: body.age, name: body.name }), { body: t.Object({ name: t.String(), age: t.Integer(), tags: t.Array(t.String()) }), response: User })
  .listen(4000)
