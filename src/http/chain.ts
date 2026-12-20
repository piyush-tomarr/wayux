import { isPromise, type Maybe } from '../base/promise.ts'
import { type Context, RESERVED, type Reply } from './context.ts'
import type { ErrorMap } from './errors.ts'
import type { AnyMiddleware } from './middleware.ts'
import { fromResponse } from './reply.ts'

/** Handles one request. `values` holds the raw path params. */
export type Runner = (c: Context, values: string[]) => Maybe<Reply>

/** Lists middleware in running order. Each one runs once, however many others need it. */
export function order(
  use: readonly AnyMiddleware[],
  seen = new Set<AnyMiddleware>(),
): AnyMiddleware[] {
  for (const m of use) {
    if (seen.has(m)) continue
    order(m.use, seen)
    seen.add(m)
  }
  return [...seen]
}

/** Joins the errors of a route and its middleware. Throws when two of them disagree. */
export function errorsOf(
  use: readonly AnyMiddleware[],
  own: ErrorMap = {},
  name = 'app',
): ErrorMap {
  const all: Record<string, number> = {}
  for (const [code, status] of [...use.map((m) => m.errors), own].flatMap(Object.entries)) {
    if (!Number.isInteger(status) || status < 400 || status > 599) {
      throw new Error(`${name}: error "${code}" needs a status from 400 to 599`)
    }
    if (all[code] && all[code] !== status) {
      throw new Error(`${name}: error "${code}" is declared as both ${all[code]} and ${status}`)
    }
    all[code] = status
  }
  return all
}

/** Runs the middleware, then `end`. Stays sync until something returns a promise. */
export function chain(use: readonly AnyMiddleware[], end: Runner, errors?: ErrorMap): Runner {
  const ordered = order(use)
  const declared = errors ?? errorsOf(ordered)
  const steps = ordered.map((m) => m.run)

  const runFrom = (start: number, c: Context, values: string[]): Maybe<Reply> => {
    for (let i = start; i < steps.length; i++) {
      const result = steps[i]!(c)
      if (isPromise(result)) {
        return result.then((value) => apply(c, value) ?? runFrom(i + 1, c, values))
      }
      const stopped = apply(c, result)
      if (stopped) return stopped
    }
    return end(c, values)
  }

  return (c, values) => {
    c._errors = declared
    return runFrom(0, c, values)
  }
}

/** Adds what a middleware returned to the context. A Response ends the request. */
function apply(c: Context, result: unknown): Reply | undefined {
  if (result === undefined || result === null) return
  if (result instanceof Response) return fromResponse(result)
  if (typeof result !== 'object') {
    throw new TypeError('A middleware may return an object, a Response or nothing')
  }
  for (const [key, value] of Object.entries(result)) {
    if (RESERVED.has(key)) throw new TypeError(`A middleware may not replace "c.${key}"`)
    ;(c as any)[key] = value
  }
}
