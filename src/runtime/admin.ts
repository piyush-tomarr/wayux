import { type App, createApp } from '../app/app.ts'
import { route } from '../http/route.ts'
import { createMetrics } from './metrics.ts'

export type State = 'starting' | 'up' | 'stopping'

const METRICS_TYPE = 'text/plain; version=0.0.4; charset=utf-8'

/** Probes and metrics. Kept apart from the main app so they stay off the public port. */
export function createAdmin(app: App<any>, getState: () => State) {
  const metrics = createMetrics()
  app._watch.request.push(metrics.onRequest)
  app._watch.event.push(metrics.onEvent)
  return createApp({
    routes: [
      // Never checks other systems, or a slow database would restart every pod.
      route.get('/livez', () => ({ ok: true })),
      route.get('/readyz', async (c) => {
        const state = getState()
        const { ok, checks } = state === 'up' ? await app.ready() : { ok: false, checks: {} }
        c.status = ok ? 200 : 503
        return { ok, state, checks }
      }),
      route.get('/metrics', () => {
        return new Response(metrics.toText(), { headers: { 'content-type': METRICS_TYPE } })
      }),
    ],
  })
}
