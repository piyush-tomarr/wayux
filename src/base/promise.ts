export type Maybe<T> = T | Promise<T>

/** Lets sync work stay sync, which saves a tick on every request. */
export const isPromise = (value: unknown): value is Promise<any> =>
  typeof value === 'object' && value !== null && typeof (value as any).then === 'function'

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
