import Koa from 'koa'; import KR, { Router as R2 } from '@koa/router'; import * as bp from '@koa/bodyparser'; import * as z from 'zod'
const Router = R2 ?? KR, bodyParser = bp.bodyParser ?? bp.default
const User = z.object({ id: z.int(), name: z.string() }), P = z.object({ id: z.coerce.number().int() }), Q = z.object({ name: z.string() }), B = z.object({ name: z.string(), age: z.int(), tags: z.array(z.string()) })
const app = new Koa(), r = new Router(); app.use(bodyParser())
r.get('/', (c) => { c.body = 'hi' })
r.get('/users/:id', (c) => { const p = P.safeParse(c.params), u = Q.safeParse(c.query); if (!p.success || !u.success) { c.status = 422; return } c.body = User.parse({ id: p.data.id, name: u.data.name }) })
r.post('/users', (c) => { const b = B.safeParse(c.request.body); if (!b.success) { c.status = 422; return } c.body = User.parse({ id: b.data.age, name: b.data.name }) })
app.use(r.routes()).listen(4000)
