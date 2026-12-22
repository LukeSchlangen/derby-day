import { createSeedField } from "#domain/Horse"
import { type AppUser, makeCpuPlayer } from "#domain/Player"
import { AUTO_RESET_SECONDS, COUNTDOWN_SECONDS } from "#domain/Race"
import { SoundProvider } from "#sound/SoundProvider"
import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { ToastProvider } from "effect/ui/kit"
import { Story } from "effect/ui/testing"
import {
  RaceBroadcastMessage,
  RaceBroadcastNoDeps,
  ResetRaceCmd,
  SaveRaceResultCmd,
  SendDockWhipCmd
} from "./RaceBroadcast.ts"

const user: AppUser = {
  uid: "u1",
  name: "Jordan",
  email: "jordan@derby.demo",
  photoUrl: null,
  emailVerified: true,
  mode: "demo"
}
const horses = createSeedField(8).slice(0, 3).map((horse, index) => ({
  ...horse,
  player: index === 0
    ? { name: "Jordan", email: user.email, photoUrl: null, uid: user.uid, isComputer: false }
    : makeCpuPlayer()
}))

describe("RaceBroadcast (Story)", () => {
  it.effect("counts down 3 -> 2 -> 1 -> Running", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(RaceBroadcastNoDeps, { user, horses, trackId: "turf-day" })
      s.shared(SoundProvider, { muted: true })
      assert.strictEqual(s.model.phase, "Countdown")
      assert.strictEqual(s.model.countdownRemaining, COUNTDOWN_SECONDS)

      s.send(RaceBroadcastMessage.CountdownTick())
      assert.strictEqual(s.model.countdownRemaining, 2)
      s.send(RaceBroadcastMessage.CountdownTick())
      assert.strictEqual(s.model.countdownRemaining, 1)
      s.send(RaceBroadcastMessage.CountdownTick())
      assert.strictEqual(s.model.phase, "Running")
      assert.strictEqual(s.model.countdownRemaining, 0)
    }))

  it.effect("applies ReceivedWhip boosts, saves race result exactly once on finish, supports hold, and triggers ResetRaceCmd only once", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(RaceBroadcastNoDeps, { user, horses, trackId: "dirt-night" })
      s.shared(SoundProvider, { muted: true })
        .given((model) => ({
          ...model,
          phase: "Running" as const,
          countdownRemaining: 0
        }))
        .send(
          RaceBroadcastMessage.ReceivedWhip({
            event: { horseId: "horse-1", power: 82, receivedAtMs: 500 }
          })
        )

      assert.strictEqual(s.model.runners[0]!.whip, 82)
      assert.strictEqual(s.model.runners[0]!.whipCount, 1)

      s.given((model) => ({
        ...model,
        runners: model.runners.map((r) => ({ ...r, percentLeft: 99.95 }))
      }))
        .send(RaceBroadcastMessage.FrameTick({ deltaMs: 30 }))
        .expectExact(SaveRaceResultCmd)
        .resolve(SaveRaceResultCmd, RaceBroadcastMessage.SaveSucceeded())

      assert.strictEqual(s.model.phase, "Finished")
      assert.isTrue(s.model.resultSaved)
      assert.strictEqual(s.model.autoResetRemaining, AUTO_RESET_SECONDS)

      // Extra FrameTick after finish must not re-save
      s.send(RaceBroadcastMessage.FrameTick({ deltaMs: 30 }))
      assert.strictEqual(s.pending.length, 0)

      // Holding results pauses the auto-reset countdown
      s.send(RaceBroadcastMessage.ToggledHoldResults())
        .send(RaceBroadcastMessage.AutoResetTick())
      assert.strictEqual(s.model.autoResetRemaining, AUTO_RESET_SECONDS)

      // Resuming and reaching 0 issues ResetRaceCmd exactly once
      s.send(RaceBroadcastMessage.ToggledHoldResults())
        .given((model) => ({ ...model, autoResetRemaining: 1 }))
        .send(RaceBroadcastMessage.AutoResetTick())
        .expectExact(ResetRaceCmd)
        .resolve(ResetRaceCmd, RaceBroadcastMessage.ResetSucceeded())
        .sent(ToastProvider, {
          _tag: "RequestedAdd",
          toast: { id: "race-reset-ok", title: "Gates cleared for the next race!", type: "success", timeout: 2800 }
        })
      assert.strictEqual(s.model.autoResetRemaining, 0)

      // Extra AutoResetTick at 0 must not trigger a duplicate reset
      s.send(RaceBroadcastMessage.AutoResetTick())
      assert.strictEqual(s.pending.length, 0)
    }))

  it.effect("does not double-apply dock whip locally in Firebase mode", () =>
    Effect.gen(function*() {
      const fbUser: AppUser = { ...user, mode: "firebase" }
      const s = yield* Story.make(RaceBroadcastNoDeps, { user: fbUser, horses, trackId: "turf-day" })
      s.shared(SoundProvider, { muted: true })
        .given((model) => ({
          ...model,
          phase: "Running" as const,
          countdownRemaining: 0
        }))
        .send(RaceBroadcastMessage.ClickedDockWhip())
        .expectExact(SendDockWhipCmd)
        .resolve(SendDockWhipCmd, RaceBroadcastMessage.DockWhipSent())

      // Wait for whipStream instead of mutating locally
      assert.strictEqual(s.model.runners[0]!.whipCount, 0)
      assert.isBelow(s.model.dockPower, 75)
    }))
})
