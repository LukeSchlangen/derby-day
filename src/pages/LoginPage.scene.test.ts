import { AuthProvider, AuthProviderMessage } from "#auth/AuthProvider"
import { AuthState } from "#auth/AuthService"
import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { LoginPage } from "./LoginPage.ts"

describe("LoginPage (Scene)", () => {
  it.effect("sends Google Sign-In and Demo Mode messages to AuthProvider", () =>
    Effect.gen(function*() {
      const googleBtn = HtmlLocator.role("button", { name: "Sign in with Google" })
      const nameInput = HtmlLocator.role("textbox", { name: "Jockey name (optional)" })
      const demoBtn = HtmlLocator.role("button", { name: "Enter Demo Paddock" })

      const s = yield* HtmlScene.make(LoginPage, {})
      s.shared(AuthProvider, { auth: AuthState.SignedOut(), error: null, isSigningIn: false })
        .click(googleBtn)
        .sent(AuthProvider, AuthProviderMessage.RequestedGoogleSignIn())
        .type(nameInput, "Maya Stakes")
        .click(demoBtn)
        .sent(AuthProvider, AuthProviderMessage.RequestedDemoSignIn({ name: "Maya Stakes" }))
    }))

  it.effect("shows alert banner on error and disables buttons while signing in", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(LoginPage, {})
      s.shared(AuthProvider, {
        auth: AuthState.SignedOut(),
        error: "Popup blocked",
        isSigningIn: true
      })
        .expect(HtmlLocator.role("alert")).toHaveText("Popup blocked")
        .expect(HtmlLocator.role("button", { name: "Signing in…" })).toHaveAttribute("aria-disabled", "true")
        .expect(HtmlLocator.role("button", { name: "Enter Demo Paddock" })).toHaveAttribute("aria-disabled", "true")
    }))
})
