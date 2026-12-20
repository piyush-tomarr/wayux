const TRACEPARENT = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/
const ONLY_ZEROS = /^0+$/

function randomHex(bytes: number): string {
  let out = ''
  for (const byte of crypto.getRandomValues(new Uint8Array(bytes))) {
    out += byte.toString(16).padStart(2, '0')
  }
  return out
}

/** Continues a W3C trace with a new span, or starts a new trace. */
export function nextSpan(parent: string | null | undefined): string {
  const [, trace, , flags] = TRACEPARENT.exec(parent ?? '') ?? []
  if (!trace || ONLY_ZEROS.test(trace)) return `00-${randomHex(16)}-${randomHex(8)}-01`
  return `00-${trace}-${randomHex(8)}-${flags}`
}
