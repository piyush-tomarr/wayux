import type { Context } from './context.ts'
import { middleware } from './middleware.ts'

export interface CorsOptions {
  /** `'*'`, or the exact origins you allow. Required, so nothing opens by accident. */
  origin: '*' | readonly string[]
  credentials?: boolean
  headers?: readonly string[]
  expose?: readonly string[]
  /** How long browsers may remember the answer, in seconds. Default: 600. */
  maxAge?: number
}

/** Put it in the app's `use`. It covers errors and preflight requests too. */
export function cors(options: CorsOptions) {
  const { origin, credentials, expose } = options
  if (origin === '*' && credentials) {
    throw new Error('cors: credentials need a list of origins, browsers refuse "*"')
  }
  return middleware((c) => {
    if (origin !== '*') addVary(c as Context)
    const from = c.header('origin')
    if (!from || (origin !== '*' && !origin.includes(from))) return
    c.set('access-control-allow-origin', origin === '*' ? '*' : from)
    if (credentials) c.set('access-control-allow-credentials', 'true')
    if (expose) c.set('access-control-expose-headers', expose.join(', '))
    if (c.method === 'OPTIONS' && c.header('access-control-request-method')) {
      return preflight(c as Context, options)
    }
  })
}

/** Stops caches from giving one site the answer meant for another. */
function addVary(c: Context) {
  c.after(({ headers }) => {
    headers.vary = headers.vary ? `${headers.vary}, Origin` : 'Origin'
  })
}

function preflight(c: Context, { headers, maxAge = 600 }: CorsOptions): Response {
  const allowed = headers?.join(', ') ?? c.header('access-control-request-headers')
  if (allowed) c.set('access-control-allow-headers', allowed)
  c.set('access-control-allow-methods', 'GET, HEAD, POST, PUT, PATCH, DELETE')
  c.set('access-control-max-age', String(maxAge))
  return new Response(null, { status: 204 })
}
