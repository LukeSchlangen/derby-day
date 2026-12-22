import { createSeedField } from "#domain/Horse"
import { type AppUser, makeCpuPlayer, playerFromUser } from "#domain/Player"
import { SoundProvider } from "#sound/SoundProvider"
import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { ToastProvider } from "effect/ui/kit"
import { Story } from "effect/ui/testing"
import {
  ClaimHorseCmd,
  FillWithCpuCmd,
  LobbyViewMessage,
  LobbyViewNoDeps,
  ReleaseHorseCmd,
  ResetGatesCmd,
  SeedHorsesCmd,
  SetTrackCmd
} from "./LobbyView.ts"

const user: AppUser = {
  uid: "u-host",
  name: "Host Jockey",
  email: "host@derby.demo",
  photoUrl: null,
  emailVerified: true,
  mode: "demo"
}

const otherUser: AppUser = {
  uid: "u-other",
  name: "Rival Jockey",
  email: "rival@derby.demo",
  photoUrl: null,
  emailVerified: true,
  mode: "demo"
}

describe("LobbyView (Story)", () => {
  it.effect("claims open horse, ignores taken horse, and releases own horse", () =>
    Effect.gen(function*() {
      const horses = createSeedField(8).map((h, i) =>
        i === 0
          ? { ...h, player: playerFromUser(user) }
          : i === 1
          ? { ...h, player: playerFromUser(otherUser) }
          : i === 2
          ? { ...h, player: makeCpuPlayer() }
          : h
      )
      const s = yield* Story.make(LobbyViewNoDeps, { user, horses, trackId: "turf-day" })
      s.shared(SoundProvider, { muted: true })
        .send(LobbyViewMessage.ClickedHorse({ horseId: "horse-4" }))
        .expectExact(ClaimHorseCmd)
        .resolve(
          ClaimHorseCmd,
          LobbyViewMessage.ActionSucceeded({ title: "Claimed", description: null })
        )
        .sent(ToastProvider, {
          _tag: "RequestedAdd",
          toast: { id: "lobby-ok-Claimed", title: "Claimed", type: "success", timeout: 3200 }
        })

      // Taken by other player and CPU are ignored
      s.send(LobbyViewMessage.ClickedHorse({ horseId: "horse-2" }))
        .send(LobbyViewMessage.ClickedHorse({ horseId: "horse-3" }))
      assert.strictEqual(s.pending.length, 0)

      // Clicking own horse releases it
      s.send(LobbyViewMessage.ClickedHorse({ horseId: "horse-1" }))
        .expectExact(ReleaseHorseCmd)
        .resolve(
          ReleaseHorseCmd,
          LobbyViewMessage.ActionSucceeded({ title: "Released", description: null })
        )
        .sent(ToastProvider, {
          _tag: "RequestedAdd",
          toast: { id: "lobby-ok-Released", title: "Released", type: "success", timeout: 3200 }
        })
    }))

  it.effect("handles FillWithCpu, ResetGates, SeedField, and SetTrack commands", () =>
    Effect.gen(function*() {
      const horses = createSeedField(8)
      const s = yield* Story.make(LobbyViewNoDeps, { user, horses, trackId: "turf-day" })
      s.shared(SoundProvider, { muted: true })
        .send(LobbyViewMessage.ClickedStartWithCpu())
        .expectExact(FillWithCpuCmd)
        .resolve(
          FillWithCpuCmd,
          LobbyViewMessage.ActionSucceeded({ title: "Full", description: null })
        )
        .sent(ToastProvider, {
          _tag: "RequestedAdd",
          toast: { id: "lobby-ok-Full", title: "Full", type: "success", timeout: 3200 }
        })
        .send(LobbyViewMessage.ClickedResetGates())
        .expectExact(ResetGatesCmd)
        .resolve(
          ResetGatesCmd,
          LobbyViewMessage.ActionSucceeded({ title: "Cleared", description: null })
        )
        .sent(ToastProvider, {
          _tag: "RequestedAdd",
          toast: { id: "lobby-ok-Cleared", title: "Cleared", type: "success", timeout: 3200 }
        })
        .send(LobbyViewMessage.ClickedSeedField({ count: 10 }))
        .expectExact(SeedHorsesCmd)
        .resolve(
          SeedHorsesCmd,
          LobbyViewMessage.ActionSucceeded({ title: "Seeded", description: null })
        )
        .sent(ToastProvider, {
          _tag: "RequestedAdd",
          toast: { id: "lobby-ok-Seeded", title: "Seeded", type: "success", timeout: 3200 }
        })
        .send(LobbyViewMessage.SelectedTrack({ trackId: "dirt-night" }))
        .expectExact(SetTrackCmd)
        .resolve(
          SetTrackCmd,
          LobbyViewMessage.ActionSucceeded({ title: "Track", description: null })
        )
        .sent(ToastProvider, {
          _tag: "RequestedAdd",
          toast: { id: "lobby-ok-Track", title: "Track", type: "success", timeout: 3200 }
        })
    }))
})
