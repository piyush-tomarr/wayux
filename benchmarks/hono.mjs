import { Hono } from 'hono'
import { zValidator as v } from '@hono/zod-validator'
import * as z from 'zod'
const User = z.object({ id: z.int(), name: z.string() })
const app = new Hono()
  .get('/', (c) => c.text('hi'))
  .get('/users/:id', v('param', z.object({ id: z.coerce.number().int() })), v('query', z.object({ name: z.string() })), (c) => c.json(User.parse({ id: c.req.valid('param').id, name: c.req.valid('query').name })))
  .post('/users', v('json', z.object({ name: z.string(), age: z.int(), tags: z.array(z.string()) })), (c) => { const b = c.req.valid('json'); return c.json(User.parse({ id: b.age, name: b.name })) })
if (typeof Bun !== 'undefined') Bun.serve({ port: 4000, fetch: app.fetch })
else (await import('@hono/node-server')).serve({ fetch: app.fetch, port: 4000 })
