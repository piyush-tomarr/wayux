type Fetcher = { fetch(r: Request): Response | Promise<Response> }

/** Sends a request to the app without a network. */
export const http = async (app: Fetcher, path: string, init?: RequestInit) =>
  app.fetch(new Request(`http://x${path}`, init))

export const json = (body: unknown, method = 'POST'): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})

/** Keeps expected errors out of the test output. */
export const quiet = { onError() {} }
