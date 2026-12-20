# S: the fastest

**Result:** in every column of the README benchmark (Text, GET, POST), on Node and on Bun, no rival is more than 5% ahead of Wayu, and Wayu is first in most of them.

**Rivals:** Fastify, Elysia and Hono, newest versions, set up as their docs advise for production. The newest Node LTS and the newest Bun. Runs that differ by less than 5% are a tie, and the README says so.

**If we still lose:** 0.2.0-beta.1 ships anyway, with the losing column in the README and the reason. M1 starts on time. The gap becomes an issue with the label `help wanted`.

## Where the time goes today

The numbers that matter are the gaps, in microseconds (us) per request:

| README, 20 December 2026 | Text | GET | POST |
|---|--:|--:|--:|
| Node: Wayu / best other | 95 / 93 Fastify (tie) | 78 / 92 Fastify: 1.9 us behind | 69 / 77 Fastify: 1.5 us behind |
| Bun: Wayu / best other | 142 / 185 Elysia 1.4: 1.6 us behind | 114 / 102 Elysia 2 | 90 / 84 Elysia 2 (tie) |

`benchmarks/overhead.mjs` says the core takes about 1 us for GET and 1.3 us for POST on Node. That is close to the whole Node gap, so the core counts:

- A reply is cleaned against its schema into a new object, then passed to `JSON.stringify`. Fastify does both in one pass.
- On Node, `NodeSource`, the body read (a Promise and three listeners) and `send()` are not in `overhead.mjs` at all.
- On Bun, the core takes 0.03 us for Text, so the whole Text gap is in `app.fetch`: `WebSource`, `request.url`, `toResponse` and `new Response`. `overhead.mjs` does not time that either.

## Rules for every task here

- Same work as the others: validate the input, check the reply, strip undeclared fields. No shortcut that only helps the benchmark.
- No `eval` and no `new Function`, so no generated code. Closures built at startup are fine.
- Load numbers need Linux or WSL with `wrk`, `taskset` and 2 cores, as `benchmarks/run.sh` does. A task done on Windows shows `overhead.mjs` before and after in its commit message and takes load numbers from the S-2 check.
- A gain under 3% is noise. Leave it out unless it also makes the code simpler.
- Deno and Workers are not speed targets, but they must not get slower. A task that touches `src/http/web.ts` or `src/runtime/listen.ts` also runs `npm run compat -- deno=latest workerd=latest`.

## S-1 Measure where the time goes
**Files:** `benchmarks/overhead.mjs`, `benchmarks/profile.sh`, "Findings" at the end of this file

- `overhead.mjs` also times `app.fetch(new Request(...))` and the Node handler with stub `req` and `res`, so that all three paths have a number.
- On Linux or WSL, take CPU profiles (`node --cpu-prof`, and Bun's profiler) for Wayu and the best rival in all six cells. Compare the top 15 functions.
- Find out if Elysia 1.4 serves `GET /` as a Response built once at startup. If it runs no handler per request, Text on Bun counts as met when Wayu leads every rival that runs its handler, and the README says why.

Write the gap of each cell in microseconds, and the 3 largest causes, under "Findings". Change S-3 to S-6 if the findings say so.

## S-2 A speed check in CI
**Files:** `benchmarks/compare.mjs`, `.github/workflows/speed.yml`, `docs/STACK.md`

- For each pull request, build `main` and the branch into two folders. `overhead.mjs` takes the folder as an argument.
- Run `overhead.mjs` for both, 5 times, alternating. Fail when the branch is more than 5% slower on any line.
- Also run `wrk` (from apt) against both and put the table in the job summary. Do not fail on it, because shared runners are too noisy.
- Add the `wrk` use in CI to `docs/STACK.md`.

**Prove:** add a 2 us busy loop to `src/http/compile.ts` for a moment. The check must fail.

## S-3 Clean and write a reply in one pass
**Files:** `src/schema/`, `src/http/reply.ts`

At startup, build a writer from the reply schema with closures. It walks the value once, keeps only the declared fields and writes the JSON text directly.

**Tests:** for every kind of schema, the output equals `JSON.stringify` of today's cleaned value, also for strings with quotes, control characters and lone surrogates, `undefined` fields, `Date` and `toJSON`, and nested arrays. Undeclared fields never appear. Zod, Valibot and ArkType replies still work.

## S-4 Node: fewer objects per request
**Files:** `src/runtime/node.ts`

Use what S-1 found. Likely places: the `NodeSource` object, the Promise and listeners of the body read, header objects in `send()`, `Buffer.byteLength`, and `writeHead` with an object instead of a flat array.

- Never allocate memory from `content-length` before the bytes arrive. A client can send any number there.

**Tests:** `test/reply.test.ts` and `test/serve.test.ts` pass unchanged. Add: the 1 MB limit, a body that is cut short, a body without `content-length`, a wrong `content-length`, and invalid UTF-8 in JSON, which stays a 400.

## S-5 Web runtimes: less work per request
**Files:** `src/http/web.ts`, `src/app/app.ts`

Use what S-1 found in `WebSource` and `toResponse`. This path serves Bun, Deno and Workers.

**Tests:** the same tests on Node and Bun, and `npm run compat -- deno=latest workerd=latest`.

## S-6 Bun finds fixed paths itself
**Files:** `src/runtime/listen.ts`, `src/app/app.ts`

Give `Bun.serve` a `routes` table for the paths without params, so Bun finds them before our router runs. Add an entry point that takes the route Bun found, so nothing is routed twice. Paths with params keep our router, unless S-1 shows Bun's is faster.

- `drain` must also pass `routes` to `server.reload`, or routed paths stop sending `connection: close` during shutdown.

**Tests:** middleware, CORS, 404, 405 and drain on a fixed path behave as before.

## S-7 Run the benchmark again
**Files:** `benchmarks/`, `README.md`, `PLAN.md`

Newest Node LTS, newest Bun, newest version of every rival, set up as their docs advise for production. Update the tables, the runtime versions, the date and "When to choose something else". Where we still lose, it stays in the table with the reason.

**Prove:** the numbers come from a run that anyone can repeat with `benchmarks/run.sh`.

## Findings

Written by S-1.
