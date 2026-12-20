import { isPromise } from '../base/promise.ts'
import { chain, errorsOf, order, type Runner } from './chain.ts'
import type { Context } from './context.ts'
import { bodyReader, paramReader, queryReader } from './input.ts'
import type { AnyMiddleware } from './middleware.ts'
import { type Report, sender } from './reply.ts'
import type { AnyRoute } from './route-types.ts'

/** Does all the work it can at startup, so a request only runs what its route needs. */
export function compile(
  route: AnyRoute,
  shared: readonly AnyMiddleware[],
  limit: number,
  report: Report,
): Runner {
  const { options, handler } = route
  const name = `${route.method} ${route.path}`
  if (options.body && route.method === 'GET') {
    throw new Error(`${name}: GET requests cannot have a body`)
  }
  const use = order([...shared, ...(options.use ?? [])])
  const readParams = paramReader(route.path, options.params, name)
  const readQuery = options.query && queryReader(options.query)
  const readBody = options.body && bodyReader(options.body, limit)
  const send = sender(options.returns, report)

  const call = (c: Context) => {
    const result = handler(c)
    return isPromise(result) ? result.then((value) => send(c, value)) : send(c, result)
  }
  const run = chain(
    use,
    (c, values) => {
      if (readParams) c.params = readParams(values)
      if (readQuery) c.query = readQuery(c.search)
      if (!readBody) return call(c)
      return readBody(c).then((body) => {
        c.body = body
        return call(c)
      })
    },
    errorsOf(use, options.errors, name),
  )
  return (c, values) => {
    c.route = route.path
    return run(c, values)
  }
}
