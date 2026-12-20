# Wayu

A TypeScript backend framework. The same code runs as a monolith, a modular monolith, microservices or an event-driven system.

The rules for changing the code. If you are new here, start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Commands

```sh
npm install
docker compose -f compose.dev.yaml up -d --wait    # Redis, needed by the tests
npm run verify                                     # the only check that decides if work is done
npm run format                                     # fixes formatting
npm run compat -- node=20 typescript=5.0           # tries other versions, see docs/VERSIONS.md
node --test --test-name-pattern="cors" test/reply.test.ts
```

`npm run verify` needs `REDIS_URL` and Bun. It must print `VERIFIED`. A skipped test counts as a failure. Deno is checked by `npm run compat` and CI, not by `verify`.

## Where to look

| You want to | Read |
|---|---|
| Know where code belongs | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Write code that fits in | [docs/STYLE.md](docs/STYLE.md) |
| Add a tool or a package | [docs/STACK.md](docs/STACK.md) |
| Know what goes in which release | [docs/VERSIONS.md](docs/VERSIONS.md) |
| Find the next task | [PLAN.md](PLAN.md) |
| Change labels, branch rules or repository options | [.github/settings.json](.github/settings.json). CI applies it on `main` |

## Rules

- Everything in this repository is in plain English: code, comments, commits, issues and docs.
- `dependencies` stays empty. A package may only be used by its own entry point, as an optional peer.
- No `eval` and no `new Function`. Cloudflare Workers does not allow them.
- The types of one route never depend on another route. Do not raise the budget in `scripts/types-budget.mjs`.
- Types that users see need a test in `test/types.test.ts`, with `@ts-expect-error` for what must fail.
- Events arrive at least once. Never write code or docs that promise exactly once.
- Clients never see the details of an unexpected error. Send those to `onError`.
- Numbers in the README come from a real run, with code that others can run again.

## How to work

1. Write a test that fails for the right reason.
2. Make it pass with the smallest change.
3. Run `npm run verify`.
4. Make one commit. Say what changed and why, in the present tense: `fix: keep cors headers on errors`.

Do not push, publish, make tags or change the version. The owner does that.

Stop and ask before you change anything in the "Decided" table of [PLAN.md](PLAN.md).
