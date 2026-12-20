import assert from 'node:assert/strict'
import { type Broker, createApp, createBus, defineModule, event, on, t } from '../../src/index.ts'
import { until } from './until.ts'

export const Placed = event('placed', { id: t.int(), note: t.optional(t.string(), '-') })

/** Every broker has to pass this. */
export async function contract(make: () => Broker, dead: (group: string) => Promise<number>) {
  const bus = createBus(make())
  const log: string[] = []
  const errors: unknown[] = []
  let failures = 0
  const app = createApp({
    bus,
    onError: (e) => errors.push(e),
    modules: [
      defineModule('a', {
        consumers: [
          on(Placed, (d, i) => {
            log.push(`a${d.id}${d.note}#${i.attempt}`)
          }),
        ],
      }),
      defineModule('b', {
        consumers: [
          on(Placed, { retries: 2, backoff: 1 }, (d) => {
            if (d.id === 2 && failures++ < 2) throw new Error('later')
            if (d.id === 3) throw new Error('never')
            log.push(`b${d.id}`)
          }),
        ],
      }),
    ],
  })
  await app.start()
  assert.equal((await app.ready()).ok, true)
  await assert.rejects(bus.publish(Placed, { id: 'x' as any }), /id must be an integer/)
  for (const id of [1, 2, 3]) await bus.publish(Placed, { id })
  await until(() => log.length === 5 && errors.length === 1)
  assert.deepEqual([...log].sort(), ['a1-#1', 'a2-#1', 'a3-#1', 'b1', 'b2'])
  assert.equal(await dead('b'), 1)
  await app.stop()
}
