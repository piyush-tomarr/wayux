import { sleep } from '../base/promise.ts'
import type { Broker, Stop } from './broker.ts'
import { open } from './envelope.ts'
import type { Consumer, EventInfo } from './event.ts'

export interface Observer {
  onError(error: unknown, info: EventInfo): void
  onResult(event: string, consumer: string, result: 'ok' | 'dead'): void
}

const MAX_BACKOFF = 60_000

/** Subscribes one consumer. Adds checks, retries and dead letters to the broker. */
export function consume(
  broker: Broker,
  group: string,
  { event, options, handler }: Consumer,
  observer: Observer,
  closing: AbortSignal,
): Promise<Stop> {
  const { name, retries = 5, backoff = 200, concurrency = 10 } = options
  const consumer = name ? `${group}.${name}` : group

  const bury = async (message: string, info: EventInfo, error: unknown) => {
    observer.onError(error, info)
    await broker.publish(`${event.name}.dead.${consumer}`, message)
    observer.onResult(event.name, consumer, 'dead')
  }

  const work = async (message: string, info: EventInfo, data: unknown) => {
    for (let attempt = 1; ; attempt++) {
      try {
        await handler(data, { ...info, attempt })
        return observer.onResult(event.name, consumer, 'ok')
      } catch (error) {
        if (attempt > retries) return bury(message, { ...info, attempt }, error)
        // When shutting down, hand the message back instead of waiting here.
        if (closing.aborted) throw error
        await waitOrAbort(backoffFor(attempt, backoff), closing)
      }
    }
  }

  return broker.subscribe(event.name, consumer, concurrency, async (message, deliveries) => {
    const { info, data, error } = open(event, message)
    // Trying again cannot fix a message that is not valid.
    if (error) return bury(message, info, error)
    // A message that never finishes is most likely killing the process.
    if (deliveries > retries + 1) {
      const reason = `Event "${event.name}" was delivered ${deliveries} times and never finished`
      return bury(message, info, new Error(reason))
    }
    return work(message, info, data)
  })
}

/** Doubles each time. The random part keeps processes from retrying together. */
const backoffFor = (attempt: number, base: number) =>
  Math.min(base * 2 ** (attempt - 1), MAX_BACKOFF) * (0.5 + Math.random() / 2)

const waitOrAbort = (ms: number, signal: AbortSignal) =>
  Promise.race([
    sleep(ms),
    new Promise((resolve) => signal.addEventListener('abort', resolve, { once: true })),
  ])
