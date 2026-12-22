import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Button, Dialog, DialogDismissReason } from "effect/ui/kit"

const HowToPlayMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: { reason: DialogDismissReason }
})

export const HowToPlayDialog = Html.component({
  name: "HowToPlayDialog",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: HowToPlayMessage
}).make({
  init: () => ({ open: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false })
  },
  view: (h, model) =>
    Dialog(h, {
      props: { open: model.open },
      onEmit: {
        RequestedOpen: () => HowToPlayMessage.RequestedOpen(),
        RequestedClose: ({ reason }) => HowToPlayMessage.RequestedClose({ reason }),
        Settled: () => undefined
      },
      view: (dialog) =>
        h.div(
          dialog.trigger(
            Button(h, {}).class("btn btn-ghost btn-sm").attr("aria-label", "How to play")
          ).children("Rules"),
          dialog.portal(h.div)?.children(
            dialog.backdrop(h.div.class("dialog-backdrop")),
            dialog.viewport(h.div.class("dialog-viewport")).children(
              dialog.popup(h.div.class("dialog-popup")).children(
                h.div.class("dialog-header").children(
                  h.div(
                    dialog.title(h.h2.class("dialog-title")).children("How to Play Derby Day"),
                    dialog.description(h.p.class("dialog-desc")).children(
                      "Two ways to play: party style with phones + a TV, or solo right on one screen."
                    )
                  ),
                  dialog.close(h.button.class("dialog-close").attr("aria-label", "Close rules")).children("×")
                ),
                h.div.class("guide-steps").children(
                  h.div.class("guide-step").children(
                    h.span.class("guide-step-num").children("1"),
                    h.div(
                      h.strong("Claim a starting gate"),
                      h.p("Pick your thoroughbred in the Paddock Lobby. When ready, fill remaining gates with CPU jockeys to launch the race.")
                    )
                  ),
                  h.div.class("guide-step").children(
                    h.span.class("guide-step-num").children("2"),
                    h.div(
                      h.strong("Open the Race Track broadcast"),
                      h.p("Put /racetrack on a shared TV or laptop. In Demo Mode, you can even whip your horse from the dock right below the track.")
                    )
                  ),
                  h.div.class("guide-step").children(
                    h.span.class("guide-step-num").children("3"),
                    h.div(
                      h.strong("Time your whips & stamina"),
                      h.p("Each whip burns stamina and triggers a speed burst. Let stamina recover into the green Power Surge zone before the stretch run! Press Spacebar or tap the Whip button.")
                    )
                  ),
                  h.div.class("guide-step").children(
                    h.span.class("guide-step-num").children("4"),
                    h.div(
                      h.strong("Crown the winner & replay"),
                      h.p("Photo-finish results are saved to History automatically with Horse and Jockey leaderboards.")
                    )
                  )
                ),
                h.div.class("dialog-actions").children(
                  dialog.close(Button(h, {}).class("btn btn-primary")).children("Got it, to the gates")
                )
              )
            )
          )
        )
    })
})
