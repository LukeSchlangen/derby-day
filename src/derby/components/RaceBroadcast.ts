import { ConfirmActionDialog } from "#components/ConfirmActionDialog"
import { JockeyAvatar } from "#components/JockeyAvatar"
import { TrackBackground } from "#components/TrackBackground"
import {
  findUserHorseId,
  getSilkTheme,
  Horse,
  horseGifSrc,
  horseProfileSrc
} from "#domain/Horse"
import { AppUser, isComputerPlayer, isSamePlayer } from "#domain/Player"
import {
  applyWhipStamina,
  applyWhipToRunners,
  AUTO_RESET_SECONDS,
  COUNTDOWN_SECONDS,
  createRunnersFromHorses,
  FAST_WHIP_THRESHOLD,
  formatRaceTime,
  formatSplitMargin,
  INITIAL_STAMINA,
  isRaceComplete,
  ordinalPlace,
  RacePhase,
  RaceRunner,
  recoverStamina,
  sortRunnersByPosition,
  staminaTier,
  stepRaceFrame,
  WhipEvent
} from "#domain/Race"
import { buildRaceRecord, RaceRecord } from "#domain/RaceHistory"
import { getTrackVenue, TrackId } from "#domain/Track"
import { AppRoute } from "#routes"
import { SoundProvider, SoundProviderMessage } from "#sound/SoundProvider"
import { SoundService } from "#sound/SoundService"
import { Effect, Layer, Schema, Stream } from "effect"
import { Command, Component, Subscription, UiSchema } from "effect/ui"
import { Html, HtmlSubscription } from "effect/ui/html"
import { Button, Meter, Progress, Switch, ToastProvider } from "effect/ui/kit"
import { DerbyService } from "../services/DerbyService.ts"

export const RaceBroadcastMessage = UiSchema.TaggedEnum({
  CountdownTick: {},
  FrameTick: { deltaMs: Schema.Number },
  ReceivedWhip: { event: WhipEvent },
  AutoResetTick: {},
  ToggledHoldResults: {},
  ToggledKiosk: {},
  ToggledMute: {},
  ToggledResetDialog: { open: Schema.Boolean },
  ClickedResetNow: {},
  ClickedDockWhip: {},
  DockRecoveredTick: {},
  SaveSucceeded: {},
  SaveFailed: { message: Schema.String },
  ResetSucceeded: {},
  ResetFailed: { message: Schema.String },
  SoundPlayed: {},
  DockWhipSent: {}
})

export const RaceBroadcastModel = Schema.Struct({
  phase: RacePhase,
  countdownRemaining: Schema.Number,
  elapsedMs: Schema.Number,
  runners: Schema.Array(RaceRunner),
  autoResetRemaining: Schema.Number,
  holdResults: Schema.Boolean,
  resultSaved: Schema.Boolean,
  kioskMode: Schema.Boolean,
  resetDialogOpen: Schema.Boolean,
  dockPower: Schema.Number,
  raceRecordId: Schema.String
})
export type RaceBroadcastModel = typeof RaceBroadcastModel.Type

export class SaveRaceResultCmd extends Command.Service<SaveRaceResultCmd>()(
  "derby/SaveRaceResult",
  { args: { user: AppUser, record: RaceRecord }, success: RaceBroadcastMessage }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      return ({ user, record }) =>
        derby.saveRaceResult(user.mode, record).pipe(
          Effect.match({
            onSuccess: () => RaceBroadcastMessage.SaveSucceeded(),
            onFailure: (err) => RaceBroadcastMessage.SaveFailed({ message: err.message })
          })
        )
    })
  )
}

export class ResetRaceCmd extends Command.Service<ResetRaceCmd>()(
  "derby/ResetRace",
  { args: { user: AppUser, horses: Schema.Array(Horse) }, success: RaceBroadcastMessage }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      return ({ user, horses }) =>
        derby.resetRace(user.mode, horses).pipe(
          Effect.match({
            onSuccess: () => RaceBroadcastMessage.ResetSucceeded(),
            onFailure: (err) => RaceBroadcastMessage.ResetFailed({ message: err.message })
          })
        )
    })
  )
}

export class PlaySoundCmd extends Command.Service<PlaySoundCmd>()(
  "derby/PlayRaceSound",
  { args: { cue: Schema.Literals(["call", "bell", "whip", "finish"]) }, success: RaceBroadcastMessage }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const sound = yield* SoundService
      return ({ cue }) =>
        (cue === "call"
          ? sound.playCallToPost
          : cue === "bell"
          ? sound.playGateBell
          : cue === "whip"
          ? sound.playWhipCrack
          : sound.playFinishFanfare
        ).pipe(Effect.as(RaceBroadcastMessage.SoundPlayed()))
    })
  )
}

export class SendDockWhipCmd extends Command.Service<SendDockWhipCmd>()(
  "derby/SendDockWhip",
  { args: { user: AppUser, horseId: Schema.String, power: Schema.Number }, success: RaceBroadcastMessage }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      return ({ user, horseId, power }) =>
        derby.sendWhip(user.mode, horseId, power).pipe(
          Effect.ignore,
          Effect.as(RaceBroadcastMessage.DockWhipSent())
        )
    })
  )
}

export const RaceBroadcastCommandsLayer = Layer.mergeAll(
  SaveRaceResultCmd.layer,
  ResetRaceCmd.layer,
  PlaySoundCmd.layer,
  SendDockWhipCmd.layer
)

export const RaceBroadcastNoDeps = Html.component({
  name: "RaceBroadcast",
  props: Schema.Struct({
    user: AppUser,
    horses: Schema.Array(Horse),
    trackId: TrackId
  }),
  model: RaceBroadcastModel,
  message: RaceBroadcastMessage,
  reads: { sound: SoundProvider }
}).make({
  init: ($) => ({
    phase: "Countdown" as const,
    countdownRemaining: COUNTDOWN_SECONDS,
    elapsedMs: 0,
    runners: createRunnersFromHorses($.props.horses),
    autoResetRemaining: AUTO_RESET_SECONDS,
    holdResults: false,
    resultSaved: false,
    kioskMode: false,
    resetDialogOpen: false,
    dockPower: INITIAL_STAMINA,
    raceRecordId: `race-${Date.now()}-${Math.floor(Math.random() * 10000)}`
  }),
  update: {
    CountdownTick: ($) => {
      if ($.model.phase !== "Countdown") return $.model
      const next = $.model.countdownRemaining - 1
      if (next <= 0) {
        const base = $.evolve({
          phase: "Running" as const,
          countdownRemaining: 0
        })
        return $.reads.sound.muted ? base : base.run(PlaySoundCmd.make({ cue: "bell" }))
      }
      const step = $.evolve({ countdownRemaining: next })
      return next === COUNTDOWN_SECONDS - 1 && !$.reads.sound.muted
        ? step.run(PlaySoundCmd.make({ cue: "call" }))
        : step
    },
    FrameTick: ($, { deltaMs }) => {
      if ($.model.phase !== "Running") return $.model
      const nextElapsed = $.model.elapsedMs + Math.max(0, Math.min(deltaMs, 50))
      const nextRunners = stepRaceFrame($.model.runners, deltaMs, nextElapsed)
      if (isRaceComplete(nextRunners)) {
        const record = buildRaceRecord({
          id: $.model.raceRecordId,
          completedAt: Date.now(),
          trackId: $.props.trackId,
          runners: nextRunners
        })
        const finishState = $.evolve({
          phase: "Finished" as const,
          elapsedMs: nextElapsed,
          runners: nextRunners,
          resultSaved: true,
          autoResetRemaining: AUTO_RESET_SECONDS
        })
        return $.reads.sound.muted
          ? finishState.run(SaveRaceResultCmd.make({ user: $.props.user, record }))
          : finishState.run(
            SaveRaceResultCmd.make({ user: $.props.user, record }),
            PlaySoundCmd.make({ cue: "finish" })
          )
      }
      return $.evolve({
        elapsedMs: nextElapsed,
        runners: nextRunners
      })
    },
    ReceivedWhip: ($, { event }) => {
      if ($.model.phase !== "Running") return $.model
      const nextRunners = applyWhipToRunners($.model.runners, event.horseId, event.power, $.model.elapsedMs)
      return $.evolve({ runners: nextRunners })
    },
    AutoResetTick: ($) => {
      if ($.model.phase !== "Finished" || $.model.holdResults || $.model.autoResetRemaining <= 0) {
        return $.model
      }
      const next = $.model.autoResetRemaining - 1
      if (next <= 0) {
        return $.evolve({ autoResetRemaining: 0 }).run(
          ResetRaceCmd.make({ user: $.props.user, horses: [...$.props.horses] })
        )
      }
      return $.evolve({ autoResetRemaining: next })
    },
    ToggledHoldResults: ($) => $.evolve({ holdResults: (h) => !h }),
    ToggledKiosk: ($) => $.evolve({ kioskMode: (k) => !k }),
    ToggledMute: ($) => $.send(SoundProvider, SoundProviderMessage.ToggledMute()),
    ToggledResetDialog: ($, { open }) => $.evolve({ resetDialogOpen: open }),
    ClickedResetNow: ($) =>
      $.evolve({ resetDialogOpen: false }).run(
        ResetRaceCmd.make({ user: $.props.user, horses: [...$.props.horses] })
      ),
    ClickedDockWhip: ($) => {
      if ($.model.phase !== "Running") return $.model
      const myHorseId = findUserHorseId($.props.horses, $.props.user)
      if (!myHorseId) return $.model
      const currentPower = $.model.dockPower
      const nextPower = applyWhipStamina(currentPower)
      if ($.props.user.mode === "firebase") {
        const drained = $.evolve({ dockPower: nextPower })
        return $.reads.sound.muted
          ? drained.run(SendDockWhipCmd.make({ user: $.props.user, horseId: myHorseId, power: currentPower }))
          : drained.run(
            SendDockWhipCmd.make({ user: $.props.user, horseId: myHorseId, power: currentPower }),
            PlaySoundCmd.make({ cue: "whip" })
          )
      }
      const nextRunners = applyWhipToRunners($.model.runners, myHorseId, currentPower, $.model.elapsedMs)
      const updated = $.evolve({ dockPower: nextPower, runners: nextRunners })
      return $.reads.sound.muted ? updated : updated.run(PlaySoundCmd.make({ cue: "whip" }))
    },
    DockRecoveredTick: ($) => $.evolve({ dockPower: (p) => recoverStamina(p) }),
    SaveSucceeded: ($) => $.model,
    SaveFailed: ($, { message }) =>
      $.send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: { id: "save-race-err", title: "Could not save race history", description: message, type: "error" }
      }),
    ResetSucceeded: ($) =>
      $.send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: { id: "race-reset-ok", title: "Gates cleared for the next race!", type: "success", timeout: 2800 }
      }),
    ResetFailed: ($, { message }) =>
      $.send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: { id: "race-reset-err", title: "Could not reset race", description: message, type: "error", priority: "high" }
      }),
    SoundPlayed: ($) => $.model,
    DockWhipSent: ($) => $.model
  },
  subscriptions: ({ model, props }) => {
    const myHorseId = findUserHorseId(props.horses, props.user)
    const horseIds = props.horses.map((h) => h.id)
    const mode = props.user.mode

    return [
      model.phase === "Countdown" &&
        Subscription.make(
          "countdown",
          Stream.tick("1 second").pipe(
            Stream.drop(1),
            Stream.map(() => RaceBroadcastMessage.CountdownTick())
          )
        ),
      model.phase === "Running" &&
        HtmlSubscription.onAnimationFrame((deltaMs) => RaceBroadcastMessage.FrameTick({ deltaMs })),
      model.phase === "Running" &&
        Subscription.make(
          `whips-${mode}`,
          Stream.unwrap(
            Effect.gen(function*() {
              const derby = yield* DerbyService
              return derby.whipStream(mode, horseIds).pipe(
                Stream.map((event) => RaceBroadcastMessage.ReceivedWhip({ event })),
                Stream.catchCause(() => Stream.empty)
              )
            })
          )
        ),
      model.phase === "Running" &&
        myHorseId !== null &&
        Subscription.make(
          "dock-stamina",
          Stream.tick("100 millis").pipe(
            Stream.drop(1),
            Stream.map(() => RaceBroadcastMessage.DockRecoveredTick())
          )
        ),
      model.phase === "Finished" &&
        !model.holdResults &&
        model.autoResetRemaining > 0 &&
        Subscription.make(
          "auto-reset",
          Stream.tick("1 second").pipe(
            Stream.drop(1),
            Stream.map(() => RaceBroadcastMessage.AutoResetTick())
          )
        ),
      HtmlSubscription.keySequences([
        { key: "f", message: RaceBroadcastMessage.ToggledKiosk() },
        { key: "m", message: RaceBroadcastMessage.ToggledMute() },
        ...(model.phase === "Running" && myHorseId !== null
          ? [{ key: " ", message: RaceBroadcastMessage.ClickedDockWhip() }]
          : [])
      ])
    ]
  },
  view: (h, model) => {
    const venue = getTrackVenue(h.props.trackId)
    const ordered = sortRunnersByPosition(model.runners)
    const topThree = ordered.slice(0, 3)
    const winnerTimeMs = ordered[0]?.finishTimeMs ?? null
    const leadPct = Math.round(Math.min(100, Math.max(0, ordered[0]?.percentLeft ?? 0)))
    const myHorseId = findUserHorseId(h.props.horses, h.props.user)
    const myHorse = myHorseId ? h.props.horses.find((horse) => horse.id === myHorseId) ?? null : null
    const laneCount = Math.max(1, model.runners.length)
    const soundOn = !h.reads.sound.muted
    const dockTier = staminaTier(model.dockPower)

    return h.section
      .class("race-broadcast", model.kioskMode ? "is-kiosk" : undefined)
      .attr("aria-label", `${venue.name} live race broadcast`)
      .children(
        h.div.class("race-hud").children(
          h.div.class("race-hud-left").children(
            h.span.class("race-timer").children(formatRaceTime(model.elapsedMs)),
            h.strong(venue.name),
            h.div.class("leader-ticker").children(
              topThree.map((runner, idx) => {
                const silk = getSilkTheme(runner.number)
                return h.span.class("ticker-chip").children(
                  h.span
                    .class("silk-badge silk-badge-sm")
                    .style({ backgroundColor: silk.cloth, color: silk.text, borderColor: silk.accent })
                    .children(String(idx + 1)),
                  h.span(runner.name)
                )
              })
            ),
            h.div.class("race-lead-progress").children(
              Progress(h, {
                props: { value: leadPct, valueText: `Leader progress ${leadPct}%` },
                view: (progress) =>
                  progress.root(h.div.class("progress")).children(
                    progress.track(h.div.class("progress-track race-progress-track")).children(
                      progress.indicator(h.div.class("progress-indicator"))
                    )
                  )
              })
            )
          ),
          h.div.class("race-hud-right").children(
            Switch(h, {
              props: { checked: model.kioskMode },
              onToggle: () => RaceBroadcastMessage.ToggledKiosk(),
              view: (parts) =>
                h.label.class("switch-control").children(
                  parts.root(h.button.class("switch-track").attr("aria-label", "Toggle broadcast kiosk mode")).children(
                    parts.thumb(h.span.class("switch-thumb"))
                  ),
                  h.span("Kiosk")
                )
            }),
            Switch(h, {
              props: { checked: soundOn },
              onToggle: () => RaceBroadcastMessage.ToggledMute(),
              view: (parts) =>
                h.label.class("switch-control").children(
                  parts.root(h.button.class("switch-track").attr("aria-label", "Toggle race audio")).children(
                    parts.thumb(h.span.class("switch-thumb"))
                  ),
                  h.span(soundOn ? "Sound" : "Muted")
                )
            }),
            ConfirmActionDialog(h, {
              key: "reset-race-dialog",
              open: model.resetDialogOpen,
              triggerLabel: "Reset Race",
              triggerClass: "btn btn-ghost btn-sm",
              title: "Reset gates and return to lobby?",
              description: "This clears all claimed horses and whips in one atomic update so the next race can begin.",
              confirmLabel: "Reset Gates",
              onOpenChange: (open) => RaceBroadcastMessage.ToggledResetDialog({ open }),
              onConfirm: () => RaceBroadcastMessage.ClickedResetNow()
            })
          )
        ),
        h.div.class("race-track-stage").children(
          TrackBackground(h, {
            trackId: h.props.trackId,
            scrolling: model.phase === "Running" ? "race" : "none"
          }),
          h.div.class("finish-line").attr("aria-hidden", "true"),
          h.div.class("lanes-layer").children(
            model.runners.map((runner, idx) => {
              const silk = getSilkTheme(runner.number)
              const isBoosted = runner.whip > FAST_WHIP_THRESHOLD
              const isMine = isSamePlayer(runner.player, h.props.user)
              const topPct = ((idx + 0.5) / laneCount) * 100
              const leftPct = Math.min(89, Math.max(0, (runner.percentLeft / 100) * 88))
              return h.div
                .key(runner.id)
                .class("horse-runner", isBoosted ? "is-boosted" : undefined)
                .style({ top: `${topPct}%`, left: `${leftPct}%` })
                .children(
                  h.img
                    .class("horse-runner-sprite")
                    .attr("src", horseGifSrc(runner.number, isBoosted))
                    .attr("alt", `${runner.name}`),
                  h.span.class("runner-label", isMine ? "runner-label-mine" : undefined).children(
                    h.span
                      .class("silk-badge silk-badge-sm")
                      .style({ backgroundColor: silk.cloth, color: silk.text, borderColor: silk.accent })
                      .children(String(runner.number)),
                    h.span(runner.finishPlace !== null ? ordinalPlace(runner.finishPlace) : runner.player?.name ?? runner.name)
                  )
                )
            })
          ),
          model.phase === "Countdown"
            ? h.div.class("countdown-overlay").attr("role", "status").attr("aria-live", "assertive").children(
              h.div.class("countdown-number").children(String(model.countdownRemaining)),
              h.div.class("countdown-caption").children("Riders to the Gate"),
              h.div.class("preload-sprites").attr("aria-hidden", "true").children(
                model.runners.map((runner) =>
                  h.img
                    .key(`preload-${runner.id}`)
                    .attr("src", horseGifSrc(runner.number, true))
                    .attr("alt", "")
                    .attr("width", "1")
                    .attr("height", "1")
                )
              )
            )
            : null,
          model.phase === "Running" && model.elapsedMs < 1300
            ? h.div.class("race-start-banner").attr("role", "status").attr("aria-live", "polite").children(
              "AND THEY'RE OFF!"
            )
            : null,
          model.phase === "Finished"
            ? h.div.class("podium-overlay").attr("role", "dialog").attr("aria-label", "Photo finish results").children(
              h.div.class("podium-card").children(
                h.div.class("podium-header").children(
                  h.div(
                    h.div.class("lobby-eyebrow").children(`${venue.name} · Official Result`),
                    h.h2("Photo-Finish Podium")
                  ),
                  h.span.class("race-timer").children(
                    model.holdResults ? "Results Held" : `Next race in ${model.autoResetRemaining}s`
                  )
                ),
                h.div.class("podium-top3").children(
                  [1, 0, 2].map((slotIdx) => {
                    const runner = ordered[slotIdx]
                    if (!runner) return null
                    const place = runner.finishPlace ?? slotIdx + 1
                    const isCpu = isComputerPlayer(runner.player)
                    return h.div
                      .key(`podium-${runner.id}`)
                      .class("podium-slot", `podium-slot-${place}`)
                      .children(
                        h.span.class("podium-place-label").children(ordinalPlace(place)),
                        h.img
                          .attr("src", horseProfileSrc(runner.number))
                          .attr("alt", runner.name),
                        h.strong(runner.name),
                        h.span.class("field-desc").children(
                          isCpu ? "CPU Jockey" : runner.player?.name ?? "Jockey"
                        ),
                        h.span.class("mono").children(formatRaceTime(runner.finishTimeMs))
                      )
                  })
                ),
                h.div.class("data-table-wrap").children(
                  h.table.class("data-table").children(
                    h.thead(
                      h.tr(
                        h.th("Place"),
                        h.th("Horse"),
                        h.th("Jockey"),
                        h.th("Time"),
                        h.th("Margin"),
                        h.th("Whips")
                      )
                    ),
                    h.tbody(
                      ordered.map((runner) => {
                        const silk = getSilkTheme(runner.number)
                        const isCpu = isComputerPlayer(runner.player)
                        const jockeyName = isCpu ? "CPU Jockey" : (runner.player?.name ?? "Jockey")
                        const margin = formatSplitMargin(runner.finishTimeMs, winnerTimeMs)
                        return h.tr.key(`row-${runner.id}`).children(
                          h.td.class("mono").children(ordinalPlace(runner.finishPlace ?? 0)),
                          h.td(
                            h.div.class("entity-cell").children(
                              h.span
                                .class("silk-badge silk-badge-sm")
                                .style({ backgroundColor: silk.cloth, color: silk.text, borderColor: silk.accent })
                                .children(String(runner.number)),
                              h.span(runner.name)
                            )
                          ),
                          h.td(
                            h.div.class("entity-cell").children(
                              JockeyAvatar(h, {
                                key: `podium-avatar-${runner.id}`,
                                name: jockeyName,
                                photoUrl: runner.player?.photoUrl ?? null,
                                isComputer: isCpu,
                                size: "sm"
                              }),
                              h.span(jockeyName)
                            )
                          ),
                          h.td.class("mono").children(formatRaceTime(runner.finishTimeMs)),
                          h.td.class("mono", "split-margin").children(margin || "—"),
                          h.td.class("mono").children(String(runner.whipCount))
                        )
                      })
                    )
                  )
                ),
                h.div.class("podium-actions").children(
                  h.div.class("empty-state-actions").children(
                    Button(h, {
                      onPress: RaceBroadcastMessage.ToggledHoldResults()
                    })
                      .class("btn btn-secondary")
                      .children(model.holdResults ? "Resume Auto-Reset" : "Hold Results"),
                    h.a.class("btn btn-ghost-dark").attr("href", AppRoute.History.href()).children(
                      "View Full History"
                    )
                  ),
                  Button(h, {
                    props: { disabled: h.isRunning(ResetRaceCmd) },
                    onPress: RaceBroadcastMessage.ClickedResetNow()
                  })
                    .class("btn btn-primary btn-lg")
                    .children("Race Again Now")
                )
              )
            )
            : null
        ),
        myHorse !== null && model.phase === "Running"
          ? h.div.class("whip-dock").children(
            h.div.class("whip-dock-info").children(
              h.span
                .class("silk-badge silk-badge-sm")
                .style({
                  backgroundColor: getSilkTheme(myHorse.number).cloth,
                  color: getSilkTheme(myHorse.number).text,
                  borderColor: getSilkTheme(myHorse.number).accent
                })
                .children(String(myHorse.number)),
              h.div(
                h.strong(myHorse.name),
                h.div.class("whip-btn-hint").children("Space or tap to boost")
              )
            ),
            h.div.class("whip-dock-meter").children(
              Meter(h, {
                props: { value: Math.round(model.dockPower), min: 0, max: 100 },
                view: (meter) =>
                  meter.root(h.div.class("meter", `meter-tier-${dockTier}`)).children(
                    meter.track(h.div.class("meter-track")).children(
                      meter.indicator(h.div.class("meter-indicator"))
                    )
                  )
              })
            ),
            Button(h, {
              onPress: RaceBroadcastMessage.ClickedDockWhip()
            })
              .class("btn btn-brass btn-lg")
              .children("WHIP!")
          )
          : null
      )
  }
})

export const RaceBroadcast = RaceBroadcastNoDeps.pipe(
  Component.provide(RaceBroadcastCommandsLayer)
)
