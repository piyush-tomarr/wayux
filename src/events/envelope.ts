import { nextSpan } from '../base/trace.ts'
import { checkEvent, type EventInfo, type EventType } from './event.ts'

/** CloudEvents 1.0 as JSON, so other systems can read it too. */
interface Envelope {
  specversion: '1.0'
  id: string
  source: string
  type: string
  time: string
  datacontenttype: 'application/json'
  traceparent: string
  data: unknown
}

interface Meta {
  id: string
  source: string
  parent: string | undefined
}

/** Checks the data and wraps it for sending. */
export function seal(type: EventType, data: unknown, { id, source, parent }: Meta): string {
  const envelope: Envelope = {
    specversion: '1.0',
    id,
    source,
    type: type.name,
    time: new Date().toISOString(),
    datacontenttype: 'application/json',
    traceparent: nextSpan(parent),
    data: checkEvent(type, data),
  }
  return JSON.stringify(envelope)
}

interface Opened {
  info: EventInfo
  data?: unknown
  error?: unknown
}

/** Never throws. A broken message still gets an `info` for the error report. */
export function open(type: EventType, message: string): Opened {
  let info: EventInfo = {
    id: 'unknown',
    name: type.name,
    time: '',
    attempt: 1,
    traceparent: nextSpan(undefined),
  }
  try {
    const { id, time, traceparent, data } = JSON.parse(message) as Envelope
    info = { ...info, id, time, traceparent: nextSpan(traceparent) }
    return { info, data: checkEvent(type, data) }
  } catch (error) {
    return { info, error }
  }
}
