# D: easy to use

**Result:** the common things a backend does take one obvious line in Wayu, with types that reach the client and OpenAPI.

**Where we stand**

On 20 December 2026 we wrote 12 common tasks in Wayu, Elysia 1.4, Hono 5 and Fastify 5, the way each framework's docs advise, and typechecked every file. The tasks: plain text, GET with params, POST with 201, typed errors, auth, groups, cookies, redirect, file upload, CORS, the typed client, and a test without a port.

- Wayu is the easiest for: typed errors from route to client, typed middleware context, the client, testing without a port, input schemas, CORS. It also needs no extra package for any task.
- Wayu is behind for: the 201 status (Elysia, Hono), redirects (Elysia), groups with middleware (Hono), cookies (all three), file uploads (Elysia).

**Rules for every task here**

- Today's code keeps working. A new way is added next to the old one.
- The types of one route never depend on another route. No chained app builder.
- Each task adds its new code to the README or the website, and a test in `test/types.test.ts` for the types users see.
- Show the code before and after in the commit message.

## D-1 `status` for the success reply
**Files:** `src/http/route-types.ts`, `src/http/compile.ts`, `src/app/openapi.ts`

```ts
route.post('/users', { status: 201, body: NewUser, returns: User }, (c) => create(c.body))
```

The context starts with `c.status` set to this status, so the handler can still change it. OpenAPI shows it in place of 200. A handler that returns nothing still gets 204 only when the route has no `status`.

**Tests:** 201 is sent, OpenAPI shows 201, the handler can still change `c.status`, only 2xx is accepted (a type error and a startup error for others).

## D-2 `redirect`
**Files:** `src/http/reply.ts`, `src/index.ts`

```ts
route.get('/old', () => redirect('/new', 301))
```

A relative path works on every runtime, unlike `Response.redirect`. The default is 302. Only 301, 302, 303, 307 and 308 are allowed. The client types the output as `undefined`.

**Tests:** relative and absolute paths, each status, a wrong status is a type error.

## D-3 Cookies
**Files:** `src/http/cookies.ts`, `src/http/context.ts`, `src/http/input.ts`, `src/http/route-types.ts`

```ts
route.get('/me', { cookies: { session: t.optional(t.string()) } }, (c) => {
  if (!c.cookies.session) c.cookie('session', newId(), { maxAge: 3600 })
  return { known: c.cookies.session !== undefined }
})
```

- `cookies` is checked like `query`. A route without it does not parse the header.
- `c.cookie(name, value, options)` sets one. Defaults: `Path=/`, `HttpOnly`, `SameSite=Lax` and `Secure`. `Secure` is on even for plain http, because a server behind a proxy sees http, and browsers allow it on `http://localhost`. `maxAge` is in seconds. `c.cookie(name, null)` deletes it.
- A cookie name must be an HTTP token, or `c.cookie` throws. Values are encoded.
- `cookies` and `cookie` become reserved names on the context. A middleware that returns them is a type error, and at run time each request through it fails with a 500 and a clear message to `onError`. Say so in the CHANGELOG.

**Tests:** names that start the same, a bad name, encoded values, several cookies in one reply, cookies survive an error reply, the reserved-name type error and message.

## D-4 File uploads
**Files:** those of [M3-4](m3.md), and `src/client/send.ts`, `src/client/types.ts`

Moved here from M3-4, same task: `t.file({ max, types })` checked by the first bytes, `bodyLimit` per route, OpenAPI shows `multipart/form-data`.

Also: the client sends a body as multipart when a top-level field is a `Blob`, and `t.file` is typed as `Blob` in the client, so passing a string does not compile.

```ts
route.post('/avatar', { bodyLimit: 2_000_000, body: { file: t.file({ max: 1_000_000, types: ['png', 'jpeg'] }) } }, (c) => ({ size: c.body.file.size }))
```

## D-5 `group` with middleware
**Files:** `src/http/route.ts`

```ts
group('/api/v1', [auth], (r) => [r.get('/me', (c) => c.user), r.get('/orders', listOrders)])
```

`r` is `route.with(auth)`, so every route gets its types from `r` alone. At startup, every route in the list must have each group middleware in its own `use` list, compared by identity, or the app fails to start. So auth can never be skipped by mistake, and nested groups and routes from `r.with(other)` still pass. The old `group(prefix, routes)` stays.

**Tests:** the middleware runs, `c.user` is typed, a route made with plain `route` fails at startup, nested groups, a route from `r.with(other)`.

## D-6 Small things
**Files:** `src/client/send.ts`, `src/client/types.ts`, `src/http/middleware.ts`

- `headers` in a client result is always `Headers`, empty when the network failed.
- `bearer((token, c) => ...)` makes a middleware from the `Authorization` header. It may return a Promise. A missing or wrong token is a 401 with `WWW-Authenticate: Bearer`.

**Tests:** the network case has empty headers. `bearer` refuses a missing header, a wrong scheme and an empty token, and the 401 keeps its header.
