import { test } from 'node:test'
import { memoryBroker } from '../src/index.ts'
import { contract } from './support/contract.ts'

test('events in memory: every module gets a copy, retries, dead letters', async () => {
  const broker = memoryBroker()
  await contract(
    () => broker,
    async () => broker.dead.length,
  )
})
