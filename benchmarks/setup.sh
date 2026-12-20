#!/usr/bin/env bash
# Makes one folder per framework in benchmarks/.work, so versions cannot clash. Needs wrk and 2 CPU cores.
#   npm run build && bash benchmarks/setup.sh && cd benchmarks/.work
#   bash run.sh node wayu fastify hono      requests per second
#   node gen.mjs 300 && (cd wayu && npx tsc --extendedDiagnostics)
set -e
cd "$(dirname "$0")"; here=$PWD; mkdir -p .work; cp gen.mjs run.sh post.lua .work/
add() { local name=$1; shift; mkdir -p ".work/$name"; cp "$name".* ".work/$name/"; (cd ".work/$name"; [ "$name" = nest ] || mv "$name.mjs" app.mjs; npm init -y >/dev/null; npm pkg set type=module >/dev/null; npm i --silent --legacy-peer-deps "$@" typescript@5.9 @types/node@22); }
add wayu "$here/.."
add elysia1 elysia@1.4.34 @elysiajs/node@1.4.5 @elysiajs/eden@1.4.9 @sinclair/typebox@0.34 openapi-types
add elysia2 elysia@2.0.0-rc.10 @elysia/node@2.0.0-rc.2 @elysia/eden@2.0.0-rc.2 typebox
add hono hono@5.0.3 @hono/node-server@2.1.13 @hono/zod-validator@0.9.1 zod@4
add express express@5.3.0 zod@4
add fastify fastify@5.12.10
add koa koa@3.3.1 @koa/router@16 @koa/bodyparser@6 zod@4
add nest @nestjs/core@12.7.3 @nestjs/common@12.7.3 @nestjs/platform-fastify@12.7.3 class-validator class-transformer reflect-metadata rxjs
(cd .work/nest && npx tsc nest.ts --target es2022 --module nodenext --moduleResolution nodenext --experimentalDecorators --emitDecoratorMetadata --skipLibCheck --types node && mv nest.js app.mjs)
