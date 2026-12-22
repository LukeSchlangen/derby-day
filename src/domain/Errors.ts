import { Data } from "effect"

export class AuthError extends Data.TaggedError("AuthError")<{
  readonly code?: string
  readonly message: string
}> {}

export class DerbyError extends Data.TaggedError("DerbyError")<{
  readonly operation: string
  readonly message: string
}> {}
