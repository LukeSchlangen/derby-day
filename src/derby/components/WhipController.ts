import { ConfirmActionDialog } from "#components/ConfirmActionDialog"
import { getSilkTheme, Horse, horseProfileSrc } from "#domain/Horse"
import { AppUser } from "#domain/Player"
import {
  applyWhipStamina,
  INITIAL_STAMINA,
  recoverStamina,
  staminaLabel,
  staminaTier
} from "#domain/Race"
import { AppRoute } from "#routes"
import { SoundProvider } from "#sound/SoundProvider"
import { SoundService } from "#sound/SoundService"
import { Effect, Layer, Schema, Stream } from "effect"
import { Command, Component, Subscription, UiSchema } from "effect/ui"
import { Html, HtmlSubscription } from "effect/ui/html"
import { Button, Meter, ToastProvider } from "effect/ui/kit"
import { DerbyService } from "../services/DerbyService.ts"

export const WhipControllerMessage = UiSchema.TaggedEnum({
  ClickedWhip: {},
  RecoveredTick: {},
  ClearedPulse: {},
  WhipSucceeded: {},
  WhipFailed: { message: Schema.String },
  ToggledLeaveDialog: { open: Schema.Boolean },
  ConfirmedLeaveRace: {},
  LeftRace: {},
  LeaveFailed: { message: Schema.String }
})

export class SendWhipCmd extends Command.Service<SendWhipCmd>()(
  "derby/SendWhip",
  {
    args: {
      user: AppUser,
      horseId: Schema.String,
      power: Schema.Number,
      playSound: Schema.Boolean
    },
    success: WhipControllerMessage
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      const sound = yield* SoundService
      return ({ user, horseId, power, playSound }) =>
        derby.sendWhip(user.mode, horseId, power).pipe(
          Effect.tap(() => (playSound ? sound.playWhipCrack : Effect.void)),
          Effect.match({
            onSuccess: () => WhipControllerMessage.WhipSucceeded(),
            onFailure: (err) => WhipControllerMessage.WhipFailed({ message: err.message })
          })
        )
    })
  )
}

export class LeaveHorseCmd extends Command.Service<LeaveHorseCmd>()(
  "derby/LeaveHorse",
  { args: { user: AppUser, horseId: Schema.String }, success: WhipControllerMessage }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      return ({ user, horseId }) =>
        derby.releaseHorse(user.mode, horseId, user).pipe(
          Effect.match({
            onSuccess: () => WhipControllerMessage.LeftRace(),
            onFailure: (err) => WhipControllerMessage.LeaveFailed({ message: err.message })
          })
        )
    })
  )
}

export const PulseResetCmd = Command.make(
  "derby/PulseReset",
  {},
  () => Effect.sleep("140 millis").pipe(Effect.as(WhipControllerMessage.ClearedPulse()))
)

export const WhipControllerCommandsLayer = Layer.mergeAll(
  SendWhipCmd.layer,
  LeaveHorseCmd.layer
)

export const WhipControllerModel = Schema.Struct({
  power: Schema.Number,
  whipCount: Schema.Number,
  pulsing: Schema.Boolean,
  leaveOpen: Schema.Boolean
})
export type WhipControllerModel = typeof WhipControllerModel.Type

export const WhipControllerNoDeps = Html.component({
  name: "WhipController",
  props: Schema.Struct({
    user: AppUser,
    horse: Horse
  }),
  model: WhipControllerModel,
  message: WhipControllerMessage,
  reads: { sound: SoundProvider }
}).make({
  init: () => ({
    power: INITIAL_STAMINA,
    whipCount: 0,
    pulsing: false,
    leaveOpen: false
  }),
  update: {
    ClickedWhip: ($) => {
      const currentPower = $.model.power
      const nextPower = applyWhipStamina(currentPower)
      return $.evolve({
        power: nextPower,
        whipCount: (c) => c + 1,
        pulsing: true
      }).run(
        SendWhipCmd.make({
          user: $.props.user,
          horseId: $.props.horse.id,
          power: currentPower,
          playSound: !$.reads.sound.muted
        }),
        PulseResetCmd.make()
      )
    },
    RecoveredTick: ($) =>
      $.evolve({
        power: (p) => recoverStamina(p)
      }),
    ClearedPulse: ($) => $.evolve({ pulsing: false }),
    WhipSucceeded: ($) => $.model,
    WhipFailed: ($, { message }) =>
      $.send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: { id: "whip-error", title: "Whip failed", description: message, type: "error", priority: "high" }
      }),
    ToggledLeaveDialog: ($, { open }) => $.evolve({ leaveOpen: open }),
    ConfirmedLeaveRace: ($) =>
      $.evolve({ leaveOpen: false }).run(
        LeaveHorseCmd.make({ user: $.props.user, horseId: $.props.horse.id })
      ),
    LeftRace: ($) =>
      $.send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: { id: "left-race", title: "Gate released", type: "success", timeout: 2500 }
      }),
    LeaveFailed: ($, { message }) =>
      $.send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: { id: "leave-err", title: "Could not leave race", description: message, type: "error", priority: "high" }
      })
  },
  subscriptions: () => [
    Subscription.make(
      "stamina-recover",
      Stream.tick("100 millis").pipe(
        Stream.drop(1),
        Stream.map(() => WhipControllerMessage.RecoveredTick())
      )
    ),
    HtmlSubscription.keySequences([
      { key: " ", message: WhipControllerMessage.ClickedWhip() }
    ])
  ],
  view: (h, model) => {
    const { horse } = h.props
    const silk = getSilkTheme(horse.number)
    const roundedPower = Math.round(model.power)
    const tier = staminaTier(model.power)
    const zoneClass = tier === "surge" ? "zone-surge" : tier === "strong" ? "zone-strong" : "zone-low"

    return h.div.class("whip-stage").children(
      h.section.class("whip-panel").attr("aria-label", "Jockey whip controller").children(
        h.div.class("whip-horse-header").children(
          h.img
            .class("whip-horse-img")
            .attr("src", horseProfileSrc(horse.number))
            .attr("alt", horse.name),
          h.div(
            h.h1.class("whip-horse-name").children(horse.name),
            h.div.class("whip-horse-sub").children(
              h.span
                .class("silk-badge silk-badge-sm")
                .style({ backgroundColor: silk.cloth, color: silk.text, borderColor: silk.accent })
                .children(String(horse.number)),
              h.span(`Gate #${horse.number} · ${silk.label} Silks`)
            )
          )
        ),
        h.div.class("stamina-box").children(
          h.div.class("stamina-zone-row").children(
            h.span.class("zone-badge", zoneClass).children(staminaLabel(model.power)),
            h.span.class("mono").children(`${roundedPower}%`)
          ),
          Meter(h, {
            props: {
              value: roundedPower,
              min: 0,
              max: 100,
              valueText: `${roundedPower}% stamina`
            },
            view: (meter) =>
              meter.root(h.div.class("meter", `meter-tier-${tier}`)).children(
                h.div.class("meter-head").children(
                  meter.label(h.span).children("Horse Stamina"),
                  meter.value(h.span.class("sr-only")).children(`${roundedPower}%`)
                ),
                meter.track(h.div.class("meter-track meter-track-lg")).children(
                  meter.indicator(h.div.class("meter-indicator"))
                )
              )
          })
        ),
        h.div.class("whip-btn-ring").children(
          Button(h, {
            onPress: WhipControllerMessage.ClickedWhip()
          })
            .class("whip-btn", model.pulsing ? "is-pulsing" : undefined)
            .attr("aria-label", `Whip ${horse.name}`)
            .children(
              h.span("WHIP!"),
              h.span.class("whip-btn-hint").children("Tap or Space")
            )
        ),
        h.div.class("whip-meta-stats").children(
          h.div.class("whip-stat").children(
            h.span.class("whip-stat-label").children("Whips Used"),
            h.span.class("whip-stat-value").children(String(model.whipCount))
          ),
          h.div.class("whip-stat").children(
            h.span.class("whip-stat-label").children("Next Burst"),
            h.span.class("whip-stat-value").children(`${roundedPower}`)
          )
        ),
        h.div.class("whip-actions-row").children(
          h.a
            .class("btn btn-brass")
            .attr("href", AppRoute.RaceTrack.href())
            .children("Watch Race Track"),
          ConfirmActionDialog(h, {
            key: "leave-race-dialog",
            open: model.leaveOpen,
            triggerLabel: "Leave Race",
            triggerClass: "btn btn-ghost btn-sm",
            title: "Release your horse?",
            description: `You'll step out of ${horse.name}'s saddle and return to the Paddock Lobby.`,
            confirmLabel: "Release Horse",
            onOpenChange: (open) => WhipControllerMessage.ToggledLeaveDialog({ open }),
            onConfirm: () => WhipControllerMessage.ConfirmedLeaveRace()
          })
        )
      )
    )
  }
})

export const WhipController = WhipControllerNoDeps.pipe(
  Component.provide(WhipControllerCommandsLayer)
)
