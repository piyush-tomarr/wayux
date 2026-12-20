import 'reflect-metadata'
import { Body, Controller, Get, HttpCode, Module, Param, ParseIntPipe, Post, Query, ValidationPipe, Header } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { FastifyAdapter } from '@nestjs/platform-fastify'
import { IsArray, IsInt, IsString } from 'class-validator'
class Q { @IsString() name!: string }
class B { @IsString() name!: string; @IsInt() age!: number; @IsArray() @IsString({ each: true }) tags!: string[] }
@Controller() class C {
  @Get() @Header('content-type', 'text/plain') root() { return 'hi' }
  @Get('users/:id') one(@Param('id', ParseIntPipe) id: number, @Query() q: Q) { return { id, name: q.name } }
  @Post('users') @HttpCode(200) add(@Body() b: B) { return { id: b.age, name: b.name } }
}
@Module({ controllers: [C] }) class M {}
const app = await NestFactory.create(M, new FastifyAdapter(), { logger: false })
app.useGlobalPipes(new ValidationPipe({ whitelist: true }))
await app.listen(4000, '0.0.0.0')
