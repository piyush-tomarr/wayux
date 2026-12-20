import { isPromise, type Maybe } from '../base/promise.ts'
import { describe, type Schema, toSchema, validation } from '../schema/schema.ts'
import type { SchemaLike } from '../schema/standard.ts'
import type { Context, Reply } from './context.ts'
import { type Fail, toProblem } from './errors.ts'
import { isStream, streamReply } from './stream.ts'

/** Tells the app about an error the client must not see. */
export type Report = (error: unknown, c: Context) => void

/** Builds the function that turns a handler's result into a reply. */
export function sender(returns: SchemaLike | undefined, report: Report) {
  const schema = returns && toSchema(returns)
  const clean = (value: unknown) => (schema ? cleanWith(schema, value) : value)

  return (c: Context, result: unknown): Reply => {
    if (result instanceof Response) return fromResponse(result)
    if (isStream(result)) return streamReply(c, result, clean, report)
    const value = clean(result)
    if (value === undefined) {
      return { status: c.status === 200 ? 204 : c.status, headers: {}, body: null }
    }
    if (typeof value === 'string' && !schema) {
      return reply(c.status, 'text/plain;charset=utf-8', value)
    }
    return reply(c.status, 'application/json', JSON.stringify(value))
  }
}

const reply = (status: number, type: string, body: string): Reply => ({
  status,
  headers: { 'content-type': type },
  body,
})

export const problemReply = (fail: Fail): Reply =>
  reply(fail.status, 'application/problem+json', JSON.stringify(toProblem(fail)))

/** Drops undeclared fields. A wrong shape is a bug in the handler, so it throws. */
function cleanWith(schema: Schema, value: unknown): unknown {
  const v = validation()
  const out = schema.run(value, v)
  if (v.issues.length) {
    throw new TypeError(`The reply does not match "returns": ${describe(v.issues, 'value')}`)
  }
  return out
}

export function fromResponse(response: Response): Reply {
  const { 'set-cookie': _, ...headers } = Object.fromEntries(response.headers) as Reply['headers']
  const cookies = response.headers.getSetCookie()
  if (cookies.length) headers['set-cookie'] = cookies
  return { status: response.status, headers, body: response.body }
}

/** Adds headers from `c.set`, then runs the `after` hooks, newest first. */
export function finish(c: Context, reply: Reply): Maybe<Reply> {
  if (c._headers) addHeaders(reply, c._headers)
  const hooks = c._after
  // Cleared first, so a failing hook cannot make this run twice.
  c._headers = null
  c._after = null
  if (!hooks) return reply

  const runFrom = (start: number): Maybe<Reply> => {
    for (let i = start; i >= 0; i--) {
      const result = hooks[i]!(reply)
      if (isPromise(result)) return result.then(() => runFrom(i - 1))
    }
    return reply
  }
  return runFrom(hooks.length - 1)
}

function addHeaders(reply: Reply, headers: Reply['headers']) {
  const cookies = [...(reply.headers['set-cookie'] ?? []), ...(headers['set-cookie'] ?? [])]
  Object.assign(reply.headers, headers)
  if (cookies.length) reply.headers['set-cookie'] = cookies
}
