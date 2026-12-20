import type { App } from '../app/app.ts'
import { sleep } from '../base/promise.ts'
import { createAdmin, type State } from './admin.ts'
import { listen } from './listen.ts'
import type { Listener } from './listener.ts'

export interface ServeOptions {
  /** Default: 3000. */
  port?: number
  hostname?: string
  /** A second port with `/livez`, `/readyz` and `/metrics`. */
  admin?: number | { port: number; hostname?: string }
  /** Time to keep serving after SIGTERM, in ms. Default: 5,000 in Kubernetes, else 0. */
  drain?: number
  /** Longest wait for running work after that, in ms. Default: 20,000. */
  grace?: number
  /** Shut down on SIGTERM and SIGINT, then exit. Default: true. */
  signals?: boolean
}

export interface Running {
  port: number
  url: string
  /** Finishes running requests, then stops consumers and modules. */
  close(): Promise<void>
}

// Load balancers need a moment to notice that this instance is going away.
const defaultDrain = () => ((globalThis as any).process?.env?.KUBERNETES_SERVICE_HOST ? 5_000 : 0)

/** Starts the app on Node, Bun or Deno. On Workers, export the app itself. */
export async function serve(app: App<any>, options: ServeOptions = {}): Promise<Running> {
  const { port = 3000, hostname, drain = defaultDrain(), grace = 20_000, signals = true } = options
  let state: State = 'starting'
  // Opens first, so probes get an answer while modules start.
  const admin = await listenAdmin(app, options.admin, () => state)
  const server = await startApp(app, port, hostname, admin)
  state = 'up'

  let closing: Promise<void> | undefined
  const close = (wait: number) => {
    closing ??= (async () => {
      state = 'stopping'
      server.drain()
      if (wait) await sleep(wait)
      await server.close()
      await app.stop()
      await admin?.close()
    })()
    return closing
  }
  if (signals) exitOnSignal(() => close(drain), drain + grace)
  return {
    port: server.port,
    url: `http://${hostname ?? 'localhost'}:${server.port}`,
    close: () => close(0),
  }
}

async function listenAdmin(
  app: App<any>,
  option: ServeOptions['admin'],
  getState: () => State,
): Promise<Listener | undefined> {
  if (option === undefined) return
  const { port, hostname } = typeof option === 'number' ? { port: option } : option
  return listen(createAdmin(app, getState), port, hostname)
}

async function startApp(
  app: App<any>,
  port: number,
  hostname: string | undefined,
  admin: Listener | undefined,
): Promise<Listener> {
  try {
    await app.start()
    return await listen(app, port, hostname)
  } catch (error) {
    await app.stop().catch(() => {})
    await admin?.close()
    throw error
  }
}

function exitOnSignal(close: () => Promise<void>, limit: number) {
  const { process } = globalThis as any
  if (!process?.on) return
  const fail = (reason: unknown) => {
    console.error(reason)
    process.exit(1)
  }
  const quit = () => {
    setTimeout(() => fail(`Work was still running after ${limit} ms`), limit).unref()
    close().then(() => process.exit(0), fail)
  }
  process.once('SIGTERM', quit)
  process.once('SIGINT', quit)
}
