import { Elysia, t } from 'elysia'
const isBun = typeof Bun !== 'undefined'
const opts = isBun ? {} : { adapter: (await import('@elysia/node')).node() }
const User = t.Object({ id: t.Integer(), name: t.String() })
new Elysia(opts)
  .get('/', () => 'hi')
  .get('/users/:id', { params: t.Object({ id: t.Integer() }), query: t.Object({ name: t.String() }), response: User }, ({ params, query }) => ({ id: params.id, name: query.name }))
  .post('/users', { body: t.Object({ name: t.String(), age: t.Integer(), tags: t.Array(t.String()) }), response: User }, ({ body }) => ({ id: body.age, name: body.name }))
  .listen(4000)
