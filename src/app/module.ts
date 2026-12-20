import type { Consumer } from '../events/event.ts'
import type { RouteItem, RouteOf } from '../http/route.ts'
import type { AnyRoute } from '../http/route-types.ts'

export interface ModuleOptions<R extends readonly RouteItem[]> {
  readonly routes?: R
  /** Each module gets its own copy of an event, and replicas share the work. */
  readonly consumers?: readonly Consumer[]
  /** Runs before traffic is let in, in the order modules are listed. */
  readonly start?: () => unknown
  /** Runs after the last request and event, in reverse order. */
  readonly stop?: () => unknown
  /** Return false or throw to take this instance out of rotation. */
  readonly ready?: () => unknown
}

export interface Module<R extends AnyRoute = AnyRoute> extends Omit<ModuleOptions<any>, 'routes'> {
  readonly name: string
  readonly routes: readonly RouteItem[]
  readonly _route?: R
}

/** One part of your system: its routes, its event handlers and its lifecycle. */
export function defineModule<const R extends readonly RouteItem[] = []>(
  name: string,
  options: ModuleOptions<R>,
): Module<RouteOf<R[number]>> {
  if (!/^[a-z][a-z0-9-]*$/.test(name)) {
    throw new Error(`Module name "${name}" may only use a-z, 0-9 and "-"`)
  }
  return { ...options, name, routes: options.routes ?? [] }
}

/**
 * Picks the modules this process runs: `select(modules, process.env.MODULES)`.
 * With nothing set, all of them run. The type stays complete for clients.
 */
export function select<const M extends readonly Module<any>[]>(
  modules: M,
  names: string | undefined,
): M {
  const wanted = (names ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
  if (!wanted.length) return modules
  const known = modules.map((m) => m.name)
  const wrong = wanted.find((name) => !known.includes(name))
  if (wrong) throw new Error(`There is no module "${wrong}". Known: ${known.join(', ')}`)
  return modules.filter((m) => wanted.includes(m.name)) as unknown as M
}
