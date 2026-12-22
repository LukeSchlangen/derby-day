import { LobbyView } from "#derby/components/LobbyView"
import { RaceBroadcast } from "#derby/components/RaceBroadcast"
import { LiveHorses } from "#derby/queries/LiveHorses"
import { LiveTrack } from "#derby/queries/LiveTrack"
import { areAllHorsesSelected } from "#domain/Horse"
import { AppUser } from "#domain/Player"
import { DEFAULT_TRACK_ID } from "#domain/Track"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Component, Head } from "effect/ui"
import { Html, HtmlHead } from "effect/ui/html"

const RaceTrackPageNoDeps = Html.component({
  name: "RaceTrackPage",
  props: Schema.Struct({ user: AppUser }),
  model: Schema.Null,
  message: Schema.Never,
  queries: {
    horses: { query: LiveHorses, args: ({ props }) => ({ mode: props.user.mode }) },
    track: { query: LiveTrack, args: ({ props }) => ({ mode: props.user.mode }) }
  }
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [
    Head.title("Live Race Track"),
    HtmlHead.meta({
      name: "description",
      content: "Watch the Derby Day live big-screen race broadcast with real-time whip boosts and photo-finish podium."
    })
  ],
  view: (h) => {
    const trackId = AsyncResult.isSuccess(h.queries.track) ? h.queries.track.value : DEFAULT_TRACK_ID
    return AsyncResult.match(h.queries.horses, {
      onInitial: () =>
        h.div.class("page-container").children(
          h.div.class("empty-state-card").children(
            h.div.class("spinner").attr("aria-hidden", "true"),
            h.p("Preparing racecourse broadcast…")
          )
        ),
      onFailure: () =>
        h.div.class("page-container").children(
          h.div.class("alert-banner").attr("role", "alert").children(
            "Lost connection to the race broadcast. Reconnecting…"
          )
        ),
      onSuccess: ({ value: horses }) => {
        if (areAllHorsesSelected(horses)) {
          return RaceBroadcast(h, {
            key: `race-${trackId}`,
            props: { user: h.props.user, horses, trackId }
          })
        }
        return LobbyView(h, {
          key: "racetrack-lobby",
          props: { user: h.props.user, horses, trackId }
        })
      }
    })
  }
})

export const RaceTrackPage = RaceTrackPageNoDeps.pipe(
  Component.provide([LiveHorses.layer, LiveTrack.layer])
)
