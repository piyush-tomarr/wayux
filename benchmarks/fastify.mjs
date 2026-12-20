import Fastify from 'fastify'
const S = { type: 'string' }, I = { type: 'integer' }, User = { 200: { type: 'object', required: ['id', 'name'], properties: { id: I, name: S } } }
const app = Fastify()
app.get('/', (q, s) => s.type('text/plain').send('hi'))
app.get('/users/:id', { schema: { params: { type: 'object', required: ['id'], properties: { id: I } }, querystring: { type: 'object', required: ['name'], properties: { name: S } }, response: User } }, (q, s) => s.send({ id: q.params.id, name: q.query.name }))
app.post('/users', { schema: { body: { type: 'object', required: ['name', 'age', 'tags'], properties: { name: S, age: I, tags: { type: 'array', items: S } } }, response: User } }, (q, s) => s.send({ id: q.body.age, name: q.body.name }))
await app.listen({ port: 4000, host: '0.0.0.0' })
