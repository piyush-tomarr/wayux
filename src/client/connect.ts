import { type App, createApp } from '../app/app.ts'
import type { Module } from '../app/module.ts'
import type { AnyRoute } from '../http/route-types.ts'
import { type Client, createClient } from './client.ts'
import type { ClientOptions } from './types.ts'

/**
 * A typed client for another module: `connect(billing, process.env.BILLING_URL)`.
 * Without a URL it calls the module inside this process.
 */
export function connect<R extends AnyRoute>(
  module: Module<R>,
  url?: string,
  options?: ClientOptions,
): Client<R> {
  const target = url || (createApp({ routes: module.routes }) as unknown as App<R>)
  return createClient<App<R>>(target, options) as Client<R>
}
