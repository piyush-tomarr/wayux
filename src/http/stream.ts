import type { Context, Reply } from './context.ts'
import { Fail, internalError, toProblem } from './errors.ts'

const encoder = new TextEncoder()
const HEADERS = { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' }

const DONE = 'event: done\ndata: null\n\n'
const ERROR = 'event: error\n'

export const isStream = (value: unknown): value is AsyncIterable<unknown> =>
  typeof value === 'object' && value !== null && Symbol.asyncIterator in value

/** Sends an async iterable as server-sent events. */
export function streamReply(
  c: Context,
  source: AsyncIterable<unknown>,
  clean: (value: unknown) => unknown,
  report: (error: unknown, c: Context) => void,
): Reply {
  const events = source[Symbol.asyncIterator]()
  let isOpen = true

  const next = async (): Promise<string> => {
    try {
      const { done, value } = await events.next()
      return done ? DONE : toEvent(clean(value))
    } catch (error) {
      const isSafe = error instanceof Fail
      if (!isSafe) report(error, c)
      await events.return?.()
      // The status is already sent, so the error travels as an event.
      return toEvent(toProblem(isSafe ? error : internalError()), ERROR)
    }
  }

  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const text = await next()
      if (!isOpen) return
      controller.enqueue(encoder.encode(text))
      if (text === DONE || text.startsWith(ERROR)) controller.close()
    },
    async cancel() {
      isOpen = false
      await events.return?.()
    },
  })
  return { status: c.status, headers: { ...HEADERS }, body }
}

const toEvent = (data: unknown, prefix = '') =>
  `${prefix}data: ${JSON.stringify(data) ?? 'null'}\n\n`
