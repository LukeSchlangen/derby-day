import { createSeedField } from "#domain/Horse"
import type { AppUser } from "#domain/Player"
import { INITIAL_STAMINA, WHIP_COST } from "#domain/Race"
import { SoundProvider } from "#sound/SoundProvider"
import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { ToastProvider } from "effect/ui/kit"
import { Story } from "effect/ui/testing"
import {
  LeaveHorseCmd,
  PulseResetCmd,
  SendWhipCmd,
  WhipControllerMessage,
  WhipControllerNoDeps
} from "./WhipController.ts"

const user: AppUser = {
  uid: "u1",
  name: "Jordan",
  email: "jordan@derby.demo",
  photoUrl: null,
  emailVerified: true,
  mode: "demo"
}
const horse = { ...createSeedField(8)[0]!, player: { name: "Jordan", email: user.email, photoUrl: null, uid: user.uid, isComputer: false } }

describe("WhipController (Story)", () => {
  it.effect("drains stamina, increments whipCount, and runs SendWhipCmd with pre-drain power", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(WhipControllerNoDeps, { user, horse })
      s.shared(SoundProvider, { muted: true })
        .send(WhipControllerMessage.ClickedWhip())
        .expectExact(SendWhipCmd, PulseResetCmd)

      assert.strictEqual(s.model.whipCount, 1)
      assert.strictEqual(s.model.power, INITIAL_STAMINA - WHIP_COST)
      assert.isTrue(s.model.pulsing)

      const whipCmd = s.pending.find((item) => item.command.name === "derby/SendWhip")
      assert.isDefined(whipCmd)
      assert.strictEqual((whipCmd!.command.args as { readonly power: number }).power, INITIAL_STAMINA)

      s.resolve(SendWhipCmd, WhipControllerMessage.WhipSucceeded())
        .resolve(PulseResetCmd, WhipControllerMessage.ClearedPulse())
      assert.isFalse(s.model.pulsing)
    }))

  it.effect("recovers stamina on tick without exceeding 100", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(WhipControllerNoDeps, { user, horse })
      s.given((model) => ({ ...model, power: 99.7 }))
        .send(WhipControllerMessage.RecoveredTick())
      assert.strictEqual(s.model.power, 100)
    }))

  it.effect("runs LeaveHorseCmd and sends toast on confirmation", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(WhipControllerNoDeps, { user, horse })
      s.shared(SoundProvider, { muted: true })
        .send(WhipControllerMessage.ConfirmedLeaveRace())
        .expectExact(LeaveHorseCmd)
        .resolve(LeaveHorseCmd, WhipControllerMessage.LeftRace())
        .sent(ToastProvider, {
          _tag: "RequestedAdd",
          toast: { id: "left-race", title: "Gate released", type: "success", timeout: 2500 }
        })
    }))
})
