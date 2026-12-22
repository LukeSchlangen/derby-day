import { LobbyView } from "#derby/components/LobbyView"
import { WhipController } from "#derby/components/WhipController"
import { LiveHorses } from "#derby/queries/LiveHorses"
import { LiveTrack } from "#derby/queries/LiveTrack"
import { areAllHorsesSelected, findUserHorseId } from "#domain/Horse"
import { AppUser } from "#domain/Player"
import { DEFAULT_TRACK_ID } from "#domain/Track"
import { AsyncResult } from "effect/reactivity"
import { Component, Head } from "effect/ui"
import { Html, HtmlHead } from "effect/ui/html"
import { Schema } from "effect"

const PlayerPageNoDeps = Html.component({
  name: "PlayerPage",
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
    Head.title("Paddock & Whip"),
    HtmlHead.meta({
      name: "description",
      content: "Pick your horse in the Derby Day paddock and whip for speed during the live race."
    })
  ],
  view: (h) => {
    const trackId = AsyncResult.isSuccess(h.queries.track) ? h.queries.track.value : DEFAULT_TRACK_ID
    return AsyncResult.match(h.queries.horses, {
      onInitial: () =>
        h.div.class("page-container").children(
          h.div.class("empty-state-card").children(
            h.div.class("spinner").attr("aria-hidden", "true"),
            h.p("Loading starting gates…")
          )
        ),
      onFailure: () =>
        h.div.class("page-container").children(
          h.div.class("alert-banner").attr("role", "alert").children(
            "Could not connect to the paddock right now. Retrying automatically…"
          )
        ),
      onSuccess: ({ value: horses }) => {
        const myHorseId = findUserHorseId(horses, h.props.user)
        const allSelected = areAllHorsesSelected(horses)
        const myHorse = myHorseId ? horses.find((horse) => horse.id === myHorseId) ?? null : null

        if (myHorse !== null && allSelected) {
          return WhipController(h, {
            key: `whip-${myHorse.id}`,
            props: { user: h.props.user, horse: myHorse }
          })
        }

        return LobbyView(h, {
          key: "player-lobby",
          props: { user: h.props.user, horses, trackId }
        })
      }
    })
  }
})

export const PlayerPage = PlayerPageNoDeps.pipe(
  Component.provide([LiveHorses.layer, LiveTrack.layer])
)
