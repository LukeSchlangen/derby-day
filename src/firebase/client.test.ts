import { assert, describe, it } from "@effect/vitest"
import { mapFirebaseAuthError } from "./client.ts"

describe("mapFirebaseAuthError", () => {
  it("maps known Firebase Auth error codes to friendly messages", () => {
    assert.strictEqual(mapFirebaseAuthError({ code: "auth/popup-blocked" }).code, "auth/popup-blocked")
    assert.include(mapFirebaseAuthError({ code: "auth/popup-blocked" }).message, "blocked")
    assert.include(mapFirebaseAuthError({ code: "auth/popup-closed-by-user" }).message, "cancelled")
    assert.include(mapFirebaseAuthError({ code: "auth/network-request-failed" }).message, "Network error")
    assert.include(mapFirebaseAuthError({ code: "auth/unauthorized-domain" }).message, "authorized")
    assert.include(mapFirebaseAuthError({ code: "auth/cancelled-popup-request" }).message, "already open")
  })

  it("handles generic Error instances and unknown values safely", () => {
    const fromErr = mapFirebaseAuthError(new Error("Custom failure"))
    assert.strictEqual(fromErr.code, "auth/unknown")
    assert.strictEqual(fromErr.message, "Custom failure")

    const fromUnknown = mapFirebaseAuthError("boom")
    assert.strictEqual(fromUnknown.code, "auth/unknown")
    assert.include(fromUnknown.message, "Unable to complete sign-in")
  })
})
