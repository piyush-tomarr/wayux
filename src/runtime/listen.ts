import type { App } from '../app/app.ts'
import type { Listener } from './listener.ts'

/** Opens a port on Node, Bun or Deno. */
export async function listen(app: App<any>, port: number, hostname?: string): Promise<Listener> {
  const { Bun, Deno } = globalThis as any
  if (!Bun && !Deno) return (await import('./node.ts')).listenOnNode(app, port, hostname)

  const where = { port, ...(hostname && { hostname }) }
  const fetchAndClose = async (request: Request) => {
    const response = await app.fetch(request)
    response.headers.set('connection', 'close')
    return response
  }
  if (Bun) {
    const server = Bun.serve({ ...where, fetch: app.fetch })
    return {
      port: server.port,
      drain: () => server.reload({ fetch: fetchAndClose }),
      close: () => server.stop(),
    }
  }
  let isDraining = false
  const fetch = (request: Request) => (isDraining ? fetchAndClose(request) : app.fetch(request))
  const server = Deno.serve({ ...where, onListen() {} }, fetch)
  return {
    port: server.addr.port,
    drain() {
      isDraining = true
    },
    close: () => server.shutdown(),
  }
}
