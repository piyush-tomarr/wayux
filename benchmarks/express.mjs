import express from 'express'; import * as z from 'zod'
const User = z.object({ id: z.int(), name: z.string() }), P = z.object({ id: z.coerce.number().int() }), Q = z.object({ name: z.string() }), B = z.object({ name: z.string(), age: z.int(), tags: z.array(z.string()) })
const app = express(); app.disable('x-powered-by'); app.use(express.json())
app.get('/', (q, s) => s.type('text').send('hi'))
app.get('/users/:id', (q, s) => { const p = P.safeParse(q.params), u = Q.safeParse(q.query); if (!p.success || !u.success) return s.status(422).json({}); s.json(User.parse({ id: p.data.id, name: u.data.name })) })
app.post('/users', (q, s) => { const b = B.safeParse(q.body); if (!b.success) return s.status(422).json({}); s.json(User.parse({ id: b.data.age, name: b.data.name })) })
app.listen(4000)
