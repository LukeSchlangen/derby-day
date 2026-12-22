import { Effect, Layer, Schema, Stream } from "effect"
import { Command, Component, Subscription, UiSchema } from "effect/ui"
import { AuthService, AuthState } from "./AuthService.ts"

export const AuthProviderMessage = UiSchema.TaggedEnum({
  AuthStateChanged: { auth: AuthState },
  RequestedGoogleSignIn: {},
  RequestedDemoSignIn: { name: Schema.String },
  RequestedSignOut: {},
  SucceededAuth: {},
  FailedAuth: { error: Schema.String },
  ClearedAuthError: {}
})

export const AuthProviderModel = Schema.Struct({
  auth: AuthState,
  error: Schema.NullOr(Schema.String),
  isSigningIn: Schema.Boolean
})
export type AuthProviderModel = typeof AuthProviderModel.Type

export class SignInWithGoogleCmd extends Command.Service<SignInWithGoogleCmd>()(
  "auth/SignInWithGoogle",
  { success: AuthProviderMessage }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const auth = yield* AuthService
      return () =>
        auth.signInWithGoogle.pipe(
          Effect.match({
            onSuccess: () => AuthProviderMessage.SucceededAuth(),
            onFailure: (err) => AuthProviderMessage.FailedAuth({ error: err.message })
          })
        )
    })
  )
}

export class SignInDemoCmd extends Command.Service<SignInDemoCmd>()(
  "auth/SignInDemo",
  { args: { name: Schema.String }, success: AuthProviderMessage }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const auth = yield* AuthService
      return ({ name }) =>
        auth.signInDemo(name).pipe(
          Effect.as(AuthProviderMessage.SucceededAuth())
        )
    })
  )
}

export class SignOutCmd extends Command.Service<SignOutCmd>()(
  "auth/SignOut",
  { success: AuthProviderMessage }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const auth = yield* AuthService
      return () =>
        auth.signOut.pipe(
          Effect.match({
            onSuccess: () => AuthProviderMessage.SucceededAuth(),
            onFailure: (err) => AuthProviderMessage.FailedAuth({ error: err.message })
          })
        )
    })
  )
}

export const AuthProviderCommandsLayer = Layer.mergeAll(
  SignInWithGoogleCmd.layer,
  SignInDemoCmd.layer,
  SignOutCmd.layer
)

export const AuthProvider = Component.define({
  name: "AuthProvider",
  model: AuthProviderModel,
  message: AuthProviderMessage,
  shares: {
    value: ({ model }) => model,
    receives: ["RequestedGoogleSignIn", "RequestedDemoSignIn", "RequestedSignOut", "ClearedAuthError"]
  }
}).make({
  init: () => ({
    auth: AuthState.Loading(),
    error: null,
    isSigningIn: false
  }),
  update: {
    AuthStateChanged: ($, { auth }) =>
      $.evolve({
        auth,
        isSigningIn: auth._tag === "Loading" ? $.model.isSigningIn : false
      }),
    RequestedGoogleSignIn: ($) =>
      $.evolve({ error: null, isSigningIn: true }).run(SignInWithGoogleCmd.make()),
    RequestedDemoSignIn: ($, { name }) =>
      $.evolve({ error: null, isSigningIn: true }).run(SignInDemoCmd.make({ name })),
    RequestedSignOut: ($) =>
      $.evolve({ error: null }).run(SignOutCmd.make()),
    SucceededAuth: ($) =>
      $.evolve({ error: null, isSigningIn: false }),
    FailedAuth: ($, { error }) =>
      $.evolve({ error, isSigningIn: false }),
    ClearedAuthError: ($) =>
      $.evolve({ error: null })
  },
  subscriptions: () => [
    Subscription.make(
      "auth-state",
      Stream.unwrap(
        Effect.gen(function*() {
          const auth = yield* AuthService
          return auth.authStateStream.pipe(
            Stream.map((state) => AuthProviderMessage.AuthStateChanged({ auth: state }))
          )
        })
      )
    )
  ]
})
