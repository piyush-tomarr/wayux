import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as z from 'zod'
import { createApp, route } from '../src/index.ts'
import { http } from './support/http.ts'
import { createSample } from './support/sample-app.ts'

test('openapi', async () => {
  const doc = (await (await http(createSample().app, '/openapi.json')).json()) as any
  assert.equal(doc.openapi, '3.1.0')
  const op = doc.paths['/v1/users/{id}'].get
  assert.deepEqual(op.parameters, [
    { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
  ])
  assert.equal(op.responses[404].description, 'not_found')
  assert.deepEqual(op.responses[200].content['application/json'].schema.required, ['id'])
  const zod = createApp({
    routes: [route.post('/z', { body: z.object({ n: z.number() }) }, () => 1)],
  }).openapi() as any
  assert.equal(
    zod.paths['/z'].post.requestBody.content['application/json'].schema.properties.n.type,
    'number',
  )
})
