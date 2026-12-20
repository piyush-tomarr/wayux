# Style

Code is read far more often than it is written. Someone new should understand a file in one read.

`npm run lint` checks what a tool can check. This page is about the rest.

## The short version

1. Small files, one topic each. The limit is 250 lines, most have less than 150.
2. The main function comes first, helpers below it in the order they are used.
3. Names say what, comments say why.
4. Leave early. Keep the normal path at the left edge.
5. Do work at startup, not per request.
6. Let the types stop the mistake, and let the message explain it.

## Names

| Kind | Form | Examples |
|---|---|---|
| Function | verb first | `readBody`, `createBus`, `toResponse` |
| Yes or no | `is`, `has`, `should` | `isDraining`, `hasUnreadBody` |
| Factory | `create` + thing | `createApp`, `createMetrics` |
| Conversion | `to` + result | `toProblem`, `toSchema` |
| Constant | capitals | `MAX_BACKOFF` |
| Type | what it gives | `PathParam`, `RouteContext` |
| Internal field | `_` + name | `_types`, `_after` |

No short forms such as `ctx`, `req2` or `cfg`. The only one-letter names are `c` for the context, `t` for the schema builder, type parameters such as `K` and `X`, and loop or callback values used on the same line.

## Comments

A comment is one line. It says something the code cannot say. Use two or three lines only for a public function.

```ts
// Good: the reason is not visible in the code.
// Reading all at once is almost 3 times faster on Bun.
const bytes = new Uint8Array(await request.arrayBuffer())

// Bad: repeats the code.
// Read the body into a byte array
const bytes = new Uint8Array(await request.arrayBuffer())
```

- `/** ... */` is for things other files or users call. Editors show it. Give a default when there is one.
- `//` is for a reason, a trap or a limit.
- No history ("changed from"), no names, no dates, no `TODO` without a task id.
- Use simple English and full sentences.

## Functions

- Up to three arguments. After that, use an object.
- The linter refuses a function with a complexity above 15. Split it by meaning, not by length.
- Return early instead of nesting:

```ts
if (value === undefined) return issue(field, 'is required')
if (value.length > max) return issue(field, `must be at most ${max} characters`)
return value
```

- `const` arrow functions for one expression, `function` for anything longer.

## Errors

- `throw c.fail('not_found')` when the client may see it. `throw new Error(...)` when it is a bug.
- A message says what is wrong and what to do: `Module "billing" has consumers, so the app needs a "bus"`.
- Find mistakes at startup when you can. A crash on deploy is better than a bad answer at night.
- An empty `catch` needs a comment, unless the line before it makes the reason clear.

## Types

- `any` is fine inside, never in what users see. Public functions have exact types.
- Use `const` type parameters, so users never write `as const`.
- Use `readonly` for options and shared data.
- No `enum`, no `namespace`, no constructor shortcuts. Node runs our TypeScript without a build, and it cannot run those. `erasableSyntaxOnly` in `tsconfig.json` refuses them.

## Advanced techniques

Use one of these when it solves a problem you have. Each has a place to copy from.

### Stay sync until you cannot

An `await` costs a tick even when nothing waits. Most requests never need one.

```ts
const result = handler(c)
return isPromise(result) ? result.then((value) => send(c, value)) : send(c, result)
```

See `http/compile.ts` and `http/chain.ts`.

### Compile once, run many times

Read the options at startup and return a function that already knows the answer.

```ts
const readQuery = options.query && queryReader(options.query)
// per request
if (readQuery) c.query = readQuery(c.search)
```

See `http/compile.ts`.

### Types that carry information

An optional field that is never set can hold types. The client reads them, and the bundle stays empty.

```ts
export interface Route<M, P, Input, Output, Code> {
  readonly _types?: { input: Input; output: Output; code: Code }
}
```

See `http/route-types.ts`.

### Look up, do not search

A generic call such as `api.get('/users/:id')` makes the compiler search all routes on every call. A property does not. For 300 routes this went from 2.4 million type instantiations to 265 thousand.

```ts
export type Client<R> = { readonly [X in R as `${X['method']} ${X['path']}`]: Call<X> }
```

See `client/client.ts`.

### Put the message in the type

```ts
[K in keyof Params]: K extends PathParam<P> ? unknown : `":${K}" is not in the path`
```

The editor then shows `":uid" is not in the path`. See `CheckParams`.

### Collect every problem

Validation pushes to a list and goes on, so the user fixes a form once and not five times. The path is only built when something is wrong. See `runChild` in `schema/schema.ts`.

### Build objects once

Set every field of a hot object in the constructor. The engine then keeps one fast layout for all of them. See `http/context.ts`.

### Clear before you run

```ts
const hooks = c._after
c._after = null
```

When a hook throws, the error path cannot run the same hooks again. See `finish` in `http/reply.ts`.

### One contract, many adapters

Every broker runs the same tests. A new one is done when `contract()` passes. See `test/support/contract.ts`.

### Race against the end

Long waits also listen for the shutdown signal, so a deploy never waits for a retry. See `waitOrAbort` in `events/consume.ts`.

## Before you open a pull request

- Read your own diff once from top to bottom. Is there a comment you can replace with a better name?
- Can you delete something?
- Measure before you make code harder to read for speed: `node benchmarks/overhead.mjs`.
