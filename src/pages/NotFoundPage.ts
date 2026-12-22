import { AppRoute } from "#routes"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"

export const NotFoundPage = Html.component({
  name: "NotFoundPage",
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [Head.title("Off Course")],
  view: (h) =>
    h.div.class("page-container").children(
      h.div.class("empty-state-card").children(
        h.h1("Looks like you wandered off the track"),
        h.p("We couldn't find that Derby Day route. Head back to the Paddock Lobby or live Race Track."),
        h.div.class("empty-state-actions").children(
          h.a.class("btn btn-primary").attr("href", AppRoute.Player.href()).children("Back to Paddock"),
          h.a.class("btn btn-secondary").attr("href", AppRoute.RaceTrack.href()).children("Open Race Track")
        )
      )
    )
})
