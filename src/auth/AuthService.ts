import { AuthError } from "#domain/Errors"
import { AppUser } from "#domain/Player"
import { createGoogleProvider, getFirebaseAuth, mapFirebaseAuthError } from "#firebase/client"
import { Context, Effect, Layer, Queue, Schema, Stream } from "effect"
import { UiSchema } from "effect/ui"
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut, type User } from "firebase/auth"

export const AuthState = UiSchema.TaggedEnum({
  Loading: {},
  SignedOut: {},
  SignedIn: { user: AppUser }
})
export type AuthState = typeof AuthState.Type

export const trimFirebaseUser = (user: User): AppUser => ({
  uid: user.uid,
  name: user.displayName?.trim() || user.email?.split("@")[0] || "Derby Jockey",
  email: user.email || `${user.uid}@derby-day.local`,
  photoUrl: user.photoURL || null,
  emailVerified: user.emailVerified,
  mode: "firebase"
})

export const makeDemoUser = (displayName?: string): AppUser => {
  const cleaned = displayName?.trim()
  const finalName = cleaned && cleaned.length > 0 ? cleaned.slice(0, 40) : "Guest Jockey"
  return {
    uid: "demo-jockey",
    name: finalName,
    email: "guest@derby-day.demo",
    photoUrl: null,
    emailVerified: true,
    mode: "demo"
  }
}

const DEMO_STORAGE_KEY = "derby-day:demo-user"

const readStoredDemoUser = (): AppUser | null => {
  if (typeof window === "undefined") return null
  try {
    const params = new URLSearchParams(window.location.search)
    if (params.get("demo") === "1") {
      const autoUser = makeDemoUser(params.get("name") ?? undefined)
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(autoUser))
      return autoUser
    }
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    const result = Schema.decodeUnknownOption(AppUser)(parsed)
    return result._tag === "Some" && result.value.mode === "demo" ? result.value : null
  } catch {
    return null
  }
}

const writeStoredDemoUser = (user: AppUser | null): void => {
  if (typeof window === "undefined") return
  try {
    if (user === null) {
      window.localStorage.removeItem(DEMO_STORAGE_KEY)
    } else {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(user))
    }
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export class AuthService extends Context.Service<AuthService, {
  readonly authStateStream: Stream.Stream<AuthState>
  readonly signInWithGoogle: Effect.Effect<AppUser, AuthError>
  readonly signInDemo: (name?: string) => Effect.Effect<AppUser>
  readonly signOut: Effect.Effect<void, AuthError>
}>()("derby/AuthService") {
  static readonly layerLive = Layer.sync(AuthService, () => {
    let demoUser: AppUser | null = readStoredDemoUser()
    let currentState: AuthState = demoUser
      ? AuthState.SignedIn({ user: demoUser })
      : AuthState.Loading()
    const listeners = new Set<(state: AuthState) => void>()

    const notify = (next: AuthState) => {
      currentState = next
      for (const listener of listeners) {
        listener(next)
      }
    }

    return AuthService.of({
      authStateStream: Stream.callback<AuthState>((queue) =>
        Effect.gen(function*() {
          const emit = (state: AuthState) => {
            Queue.offerUnsafe(queue, state)
          }
          listeners.add(emit)
          emit(currentState)

          let unsubscribe: (() => void) | null = null
          try {
            const auth = getFirebaseAuth()
            unsubscribe = onAuthStateChanged(
              auth,
              (firebaseUser) => {
                if (firebaseUser) {
                  demoUser = null
                  writeStoredDemoUser(null)
                  notify(AuthState.SignedIn({ user: trimFirebaseUser(firebaseUser) }))
                } else if (demoUser) {
                  notify(AuthState.SignedIn({ user: demoUser }))
                } else {
                  notify(AuthState.SignedOut())
                }
              },
              () => {
                if (demoUser) {
                  notify(AuthState.SignedIn({ user: demoUser }))
                } else {
                  notify(AuthState.SignedOut())
                }
              }
            )
          } catch {
            notify(demoUser ? AuthState.SignedIn({ user: demoUser }) : AuthState.SignedOut())
          }

          yield* Effect.addFinalizer(() =>
            Effect.sync(() => {
              listeners.delete(emit)
              unsubscribe?.()
            })
          )
        })
      ),

      signInWithGoogle: Effect.tryPromise({
        try: async () => {
          const auth = getFirebaseAuth()
          const result = await signInWithPopup(auth, createGoogleProvider())
          const user = trimFirebaseUser(result.user)
          demoUser = null
          writeStoredDemoUser(null)
          notify(AuthState.SignedIn({ user }))
          return user
        },
        catch: (error) => new AuthError(mapFirebaseAuthError(error))
      }),

      signInDemo: (name?: string) =>
        Effect.sync(() => {
          const user = makeDemoUser(name)
          demoUser = user
          writeStoredDemoUser(user)
          notify(AuthState.SignedIn({ user }))
          return user
        }),

      signOut: Effect.tryPromise({
        try: async () => {
          if (demoUser) {
            demoUser = null
            writeStoredDemoUser(null)
          }
          try {
            const auth = getFirebaseAuth()
            if (auth.currentUser) {
              await firebaseSignOut(auth)
            }
          } catch {
            // Even if Firebase isn't reachable in Demo Mode, complete local sign-out
          }
          notify(AuthState.SignedOut())
        },
        catch: (error) => new AuthError(mapFirebaseAuthError(error))
      })
    })
  })

  static readonly layerMemory = (initialUser: AppUser | null = null) =>
    Layer.sync(AuthService, () => {
      let state: AuthState = initialUser
        ? AuthState.SignedIn({ user: initialUser })
        : AuthState.SignedOut()
      const listeners = new Set<(next: AuthState) => void>()

      const notify = (next: AuthState) => {
        state = next
        for (const listener of listeners) {
          listener(next)
        }
      }

      return AuthService.of({
        authStateStream: Stream.callback<AuthState>((queue) =>
          Effect.gen(function*() {
            const emit = (next: AuthState) => {
              Queue.offerUnsafe(queue, next)
            }
            listeners.add(emit)
            emit(state)
            yield* Effect.addFinalizer(() =>
              Effect.sync(() => {
                listeners.delete(emit)
              })
            )
          })
        ),
        signInWithGoogle: Effect.sync(() => {
          const user: AppUser = {
            uid: "test-google-user",
            name: "Ada Lovelace",
            email: "ada@example.com",
            photoUrl: null,
            emailVerified: true,
            mode: "firebase"
          }
          notify(AuthState.SignedIn({ user }))
          return user
        }),
        signInDemo: (name?: string) =>
          Effect.sync(() => {
            const user = makeDemoUser(name)
            notify(AuthState.SignedIn({ user }))
            return user
          }),
        signOut: Effect.sync(() => {
          notify(AuthState.SignedOut())
        })
      })
    })
}
