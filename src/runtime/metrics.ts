import type { RequestInfo } from '../app/app.ts'

const BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]

interface Histogram {
  buckets: number[]
  sum: number
  count: number
}

const label = (value: string) =>
  `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\n')}"`

/** Prometheus metrics. Uses route patterns, not real paths, to keep the series few. */
export function createMetrics() {
  const requests = new Map<string, Histogram>()
  const events = new Map<string, number>()

  const onRequest = ({ method, route = 'none', status, ms }: RequestInfo) => {
    const key = `method=${label(method)},route=${label(route)},status="${status}"`
    const row = requests.get(key) ?? { buckets: BUCKETS.map(() => 0), sum: 0, count: 0 }
    requests.set(key, row)
    const seconds = ms / 1000
    for (const [i, limit] of BUCKETS.entries()) if (seconds <= limit) row.buckets[i]!++
    row.sum += seconds
    row.count++
  }

  const onEvent = (event: string, consumer: string, result: string) => {
    const key = `event=${label(event)},consumer=${label(consumer)},result="${result}"`
    events.set(key, (events.get(key) ?? 0) + 1)
  }

  const toText = () => {
    const lines = ['# TYPE http_request_duration_seconds histogram']
    for (const [key, row] of requests) lines.push(...histogramLines(key, row))
    lines.push('# TYPE events_handled_total counter')
    for (const [key, count] of events) lines.push(`events_handled_total{${key}} ${count}`)
    const memory = (globalThis as any).process?.memoryUsage?.().rss
    if (memory) {
      lines.push('# TYPE process_resident_memory_bytes gauge')
      lines.push(`process_resident_memory_bytes ${memory}`)
    }
    return `${lines.join('\n')}\n`
  }

  return { onRequest, onEvent, toText }
}

function histogramLines(key: string, { buckets, sum, count }: Histogram): string[] {
  const name = 'http_request_duration_seconds'
  return [
    ...buckets.map((n, i) => `${name}_bucket{${key},le="${BUCKETS[i]}"} ${n}`),
    `${name}_bucket{${key},le="+Inf"} ${count}`,
    `${name}_sum{${key}} ${sum}`,
    `${name}_count{${key}} ${count}`,
  ]
}
