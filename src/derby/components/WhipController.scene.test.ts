import { createSeedField } from "#domain/Horse"
import type { AppUser } from "#domain/Player"
import { INITIAL_STAMINA, WHIP_COST } from "#domain/Race"
import { SoundProvider } from "#sound/SoundProvider"
import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { PulseResetCmd, SendWhipCmd, WhipControllerMessage, WhipControllerNoDeps } from "./WhipController.ts"

const user: AppUser = {
  uid: "u1",
  name: "Jordan",
  email: "jordan@derby.demo",
  photoUrl: null,
  emailVerified: true,
  mode: "demo"
}
const horse = {
  ...createSeedField(8)[0]!,
  player: { name: "Jordan", email: user.email, photoUrl: null, uid: user.uid, isComputer: false }
}

describe("WhipController (Scene)", () => {
  it.effect("whips on button click and Spacebar and updates ARIA meter", () =>
    Effect.gen(function*() {
      const whipButton = HtmlLocator.role("button", { name: `Whip ${horse.name}` })
      const meter = HtmlLocator.role("meter")
      const s = yield* HtmlScene.make(WhipControllerNoDeps, { user, horse })

      s.shared(SoundProvider, { muted: true })
        .expect(meter).toHaveAttribute("aria-valuenow", String(INITIAL_STAMINA))
        .click(whipButton)
        .expectExact(SendWhipCmd, PulseResetCmd)
        .resolve(SendWhipCmd, WhipControllerMessage.WhipSucceeded())
        .resolve(PulseResetCmd, WhipControllerMessage.ClearedPulse())
        .expect(meter).toHaveAttribute("aria-valuenow", String(Math.round(INITIAL_STAMINA - WHIP_COST)))
        .fireDocument("keydown", { key: " " })
        .expectExact(SendWhipCmd, PulseResetCmd)
        .resolve(SendWhipCmd, WhipControllerMessage.WhipSucceeded())
        .resolve(PulseResetCmd, WhipControllerMessage.ClearedPulse())
        .expect(meter).toHaveAttribute("aria-valuenow", String(Math.round(INITIAL_STAMINA - WHIP_COST * 2)))
    }))
})
