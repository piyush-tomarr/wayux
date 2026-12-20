# Benchmarks

The programs behind the numbers in the [README](../README.md). Each framework does the same work: validate the input, check the reply against a schema, and remove undeclared fields.

## Time per request, no network

```sh
npm run build
node benchmarks/overhead.mjs
bun benchmarks/overhead.mjs
```

It prints microseconds per request for three paths:

| Column | What it times |
|---|---|
| core | `app.handle`: routing, validation, the handler and the reply |
| web | `app.fetch`, as Bun, Deno and Workers call it, without building the `Request`. It includes reading the reply body in JavaScript, which a real server does natively |
| node | the Node handler with stand-in `req` and `res`, as `node:http` calls it |

Lower is better. Use it before and after a change. It runs on any machine.

## Requests per second

Needs Linux or WSL with `wrk`, `taskset` and at least 2 CPU cores.

```sh
npm run build
bash benchmarks/setup.sh             # one folder per framework in benchmarks/.work
cd benchmarks/.work
bash run.sh node wayu fastify hono elysia1 elysia2
bash run.sh bun wayu elysia1 elysia2 hono
```

The server gets core 0 and `wrk` gets core 1, with 64 connections. Each framework runs 3 times. Use the middle number. Runs can differ by 10%, so read close numbers as a tie.

## Where the time goes

```sh
cd benchmarks/.work
bash ../profile.sh node wayu         # writes profiles/node-wayu.cpuprofile
bash ../profile.sh bun elysia1
```

Open the file in Chrome DevTools (Performance, load profile) or at speedscope.app.

## Type checking

```sh
cd benchmarks/.work
node gen.mjs 300
(cd wayu && npx tsc --extendedDiagnostics)
```

| File | Use |
|---|---|
| `wayu.mjs`, `fastify.mjs`, `hono.mjs`, `elysia1.mjs`, `elysia2.mjs`, `express.mjs`, `koa.mjs`, `nest.ts` | The same three routes in each framework |
| `post.lua` | The POST body for `wrk` |
| `gen.mjs` | Makes typed apps with many routes, for type check time |
