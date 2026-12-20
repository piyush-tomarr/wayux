/** Standard Schema v1, so Zod, Valibot and ArkType work as they are. */
export interface StandardSchema<In = unknown, Out = In> {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    readonly validate: (value: unknown) => StandardResult<Out> | Promise<StandardResult<Out>>
    readonly types?: { readonly input: In; readonly output: Out } | undefined
  }
}

export type StandardResult<Out> =
  | { readonly value: Out; readonly issues?: undefined }
  | { readonly issues: readonly StandardIssue[] }

export interface StandardIssue {
  readonly message: string
  readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined
}

export type AnySchema = StandardSchema<any, any>
export type Shape = { readonly [key: string]: AnySchema }
/** Where a schema is expected, a plain object of schemas works too. */
export type SchemaLike = AnySchema | Shape

/** What you may pass in. */
export type In<S> = S extends AnySchema ? InputOf<S> : S extends Shape ? ShapeIn<S> : never
/** What you get after validation. */
export type Out<S> = S extends AnySchema ? OutputOf<S> : S extends Shape ? ShapeOut<S> : never

type Types<S extends AnySchema> = NonNullable<S['~standard']['types']>
type InputOf<S extends AnySchema> = Types<S>['input']
type OutputOf<S extends AnySchema> = Types<S>['output']

export type Simplify<T> = { [K in keyof T]: T[K] } & {}
type OptionalIn<S extends Shape> = {
  [K in keyof S]: undefined extends InputOf<S[K]> ? K : never
}[keyof S]
type OptionalOut<S extends Shape> = {
  [K in keyof S]: undefined extends OutputOf<S[K]> ? K : never
}[keyof S]

export type ShapeIn<S extends Shape> = Simplify<
  { -readonly [K in Exclude<keyof S, OptionalIn<S>>]: InputOf<S[K]> } & {
    -readonly [K in OptionalIn<S>]?: InputOf<S[K]>
  }
>
export type ShapeOut<S extends Shape> = Simplify<
  { -readonly [K in Exclude<keyof S, OptionalOut<S>>]: OutputOf<S[K]> } & {
    -readonly [K in OptionalOut<S>]?: OutputOf<S[K]>
  }
>

export const isSchema = (value: unknown): value is AnySchema =>
  (typeof value === 'object' || typeof value === 'function') &&
  value !== null &&
  '~standard' in value
