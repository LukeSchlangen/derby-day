import { ConfirmActionDialog } from "#components/ConfirmActionDialog"
import { HorseCard } from "#components/HorseCard"
import { TrackSelector } from "#components/TrackSelector"
import {
  areAllHorsesSelected,
  countClaimedHorses,
  findUserHorseId,
  Horse,
  sortByNumber
} from "#domain/Horse"
import { AppUser, isComputerPlayer, isSamePlayer } from "#domain/Player"
import { TrackId } from "#domain/Track"
import { AppRoute } from "#routes"
import { SoundProvider } from "#sound/SoundProvider"
import { SoundService } from "#sound/SoundService"
import { Effect, Layer, Schema } from "effect"
import { Command, Component, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Button, makeTabs, Progress, ToastProvider } from "effect/ui/kit"
import { DerbyService } from "../services/DerbyService.ts"

const FilterTab = Schema.Literals(["all", "open", "claimed"])
type FilterTab = typeof FilterTab.Type
const FilterTabs = makeTabs({ value: FilterTab })

const filterTabItems: ReadonlyArray<{ readonly value: FilterTab; readonly label: string }> = [
  { value: "all", label: "All Gates" },
  { value: "open", label: "Open" },
  { value: "claimed", label: "Claimed" }
]

export const LobbyViewMessage = UiSchema.TaggedEnum({
  ClickedHorse: { horseId: Schema.String },
  ClickedStartWithCpu: {},
  ClickedSeedField: { count: Schema.Literals([8, 10]) },
  ClickedResetGates: {},
  ClickedCopyJoinLink: {},
  ToggledResetDialog: { open: Schema.Boolean },
  ToggledReseedDialog: { open: Schema.Boolean },
  SelectedFilter: { filter: FilterTab },
  ToggledTrackMenu: { open: Schema.Boolean },
  SelectedTrack: { trackId: TrackId },
  ActionSucceeded: { title: Schema.String, description: Schema.NullOr(Schema.String) },
  ActionFailed: { title: Schema.String, description: Schema.String }
})

export class ClaimHorseCmd extends Command.Service<ClaimHorseCmd>()(
  "derby/ClaimHorse",
  {
    args: {
      horseId: Schema.String,
      horseName: Schema.String,
      user: AppUser,
      playSound: Schema.Boolean
    },
    success: LobbyViewMessage
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      const sound = yield* SoundService
      return ({ horseId, horseName, user, playSound }) =>
        derby.claimHorse(user.mode, horseId, user).pipe(
          Effect.tap(() => (playSound ? sound.playClaimChime : Effect.void)),
          Effect.match({
            onSuccess: () =>
              LobbyViewMessage.ActionSucceeded({
                title: `Mount claimed: ${horseName}`,
                description: "Fill empty gates with CPU or wait for friends to join."
              }),
            onFailure: (err) =>
              LobbyViewMessage.ActionFailed({
                title: "Could not claim horse",
                description: err.message
              })
          })
        )
    })
  )
}

export class ReleaseHorseCmd extends Command.Service<ReleaseHorseCmd>()(
  "derby/ReleaseHorse",
  {
    args: { horseId: Schema.String, horseName: Schema.String, user: AppUser },
    success: LobbyViewMessage
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      return ({ horseId, horseName, user }) =>
        derby.releaseHorse(user.mode, horseId, user).pipe(
          Effect.match({
            onSuccess: () =>
              LobbyViewMessage.ActionSucceeded({
                title: `Released ${horseName}`,
                description: null
              }),
            onFailure: (err) =>
              LobbyViewMessage.ActionFailed({
                title: "Could not release horse",
                description: err.message
              })
          })
        )
    })
  )
}

export class FillWithCpuCmd extends Command.Service<FillWithCpuCmd>()(
  "derby/FillWithCpu",
  { args: { user: AppUser, horses: Schema.Array(Horse) }, success: LobbyViewMessage }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      return ({ user, horses }) =>
        derby.fillEmptyWithCpu(user.mode, horses).pipe(
          Effect.match({
            onSuccess: () =>
              LobbyViewMessage.ActionSucceeded({
                title: "All gates loaded!",
                description: "Head to the Race Track or start whipping on your pad."
              }),
            onFailure: (err) =>
              LobbyViewMessage.ActionFailed({
                title: "Could not fill gates",
                description: err.message
              })
          })
        )
    })
  )
}

export class SeedHorsesCmd extends Command.Service<SeedHorsesCmd>()(
  "derby/SeedHorses",
  { args: { user: AppUser, count: Schema.Literals([8, 10]) }, success: LobbyViewMessage }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      return ({ user, count }) =>
        derby.seedDefaultHorses(user.mode, count).pipe(
          Effect.match({
            onSuccess: () =>
              LobbyViewMessage.ActionSucceeded({
                title: `Seeded ${count}-horse field`,
                description: "All starting gates are open and ready."
              }),
            onFailure: (err) =>
              LobbyViewMessage.ActionFailed({
                title: "Could not seed horses",
                description: err.message
              })
          })
        )
    })
  )
}

export class SetTrackCmd extends Command.Service<SetTrackCmd>()(
  "derby/SetTrack",
  { args: { user: AppUser, trackId: TrackId }, success: LobbyViewMessage }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      return ({ user, trackId }) =>
        derby.setTrack(user.mode, trackId).pipe(
          Effect.match({
            onSuccess: () =>
              LobbyViewMessage.ActionSucceeded({
                title: "Racecourse updated",
                description: null
              }),
            onFailure: (err) =>
              LobbyViewMessage.ActionFailed({
                title: "Could not update track",
                description: err.message
              })
          })
        )
    })
  )
}

export class ResetGatesCmd extends Command.Service<ResetGatesCmd>()(
  "derby/ResetGates",
  { args: { user: AppUser, horses: Schema.Array(Horse) }, success: LobbyViewMessage }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      return ({ user, horses }) =>
        derby.resetRace(user.mode, horses).pipe(
          Effect.match({
            onSuccess: () =>
              LobbyViewMessage.ActionSucceeded({
                title: "All gates cleared",
                description: "Every starting gate is open for a fresh race."
              }),
            onFailure: (err) =>
              LobbyViewMessage.ActionFailed({
                title: "Could not reset gates",
                description: err.message
              })
          })
        )
    })
  )
}

export const CopyJoinLinkCmd = Command.make(
  "derby/CopyJoinLink",
  {},
  () =>
    Effect.tryPromise({
      try: async () => {
        if (typeof window === "undefined") {
          throw new Error("Join link unavailable outside the browser.")
        }
        const url = window.location.origin
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url)
          return url
        }
        return url
      },
      catch: (err) => (err instanceof Error ? err.message : "Could not copy join link.")
    }).pipe(
      Effect.match({
        onSuccess: (url) =>
          LobbyViewMessage.ActionSucceeded({
            title: "Join link ready",
            description: `Share ${url} so players can pick a mount.`
          }),
        onFailure: (message) =>
          LobbyViewMessage.ActionFailed({
            title: "Could not copy link",
            description: message
          })
      })
    )
)

export const LobbyViewCommandsLayer = Layer.mergeAll(
  ClaimHorseCmd.layer,
  ReleaseHorseCmd.layer,
  FillWithCpuCmd.layer,
  SeedHorsesCmd.layer,
  SetTrackCmd.layer,
  ResetGatesCmd.layer
)

const LobbyViewModel = Schema.Struct({
  filter: FilterTab,
  trackMenuOpen: Schema.Boolean,
  resetDialogOpen: Schema.Boolean,
  reseedDialogOpen: Schema.Boolean
})

export const LobbyViewNoDeps = Html.component({
  name: "LobbyView",
  props: Schema.Struct({
    user: AppUser,
    horses: Schema.Array(Horse),
    trackId: TrackId
  }),
  model: LobbyViewModel,
  message: LobbyViewMessage,
  reads: { sound: SoundProvider }
}).make({
  init: () => ({
    filter: "all" as const,
    trackMenuOpen: false,
    resetDialogOpen: false,
    reseedDialogOpen: false
  }),
  update: {
    ClickedHorse: ($, { horseId }) => {
      const horse = $.props.horses.find((h) => h.id === horseId)
      if (!horse) return $.model
      if (isSamePlayer(horse.player, $.props.user)) {
        return $.run(
          ReleaseHorseCmd.make({
            horseId: horse.id,
            horseName: horse.name,
            user: $.props.user
          })
        )
      }
      if (horse.player !== null || isComputerPlayer(horse.player)) {
        return $.model
      }
      return $.run(
        ClaimHorseCmd.make({
          horseId: horse.id,
          horseName: horse.name,
          user: $.props.user,
          playSound: !$.reads.sound.muted
        })
      )
    },
    ClickedStartWithCpu: ($) => {
      if ($.props.horses.length === 0) return $.model
      return $.run(
        FillWithCpuCmd.make({
          user: $.props.user,
          horses: [...$.props.horses]
        })
      )
    },
    ClickedSeedField: ($, { count }) =>
      $.evolve({ reseedDialogOpen: false }).run(
        SeedHorsesCmd.make({ user: $.props.user, count })
      ),
    ClickedResetGates: ($) =>
      $.evolve({ resetDialogOpen: false }).run(
        ResetGatesCmd.make({ user: $.props.user, horses: [...$.props.horses] })
      ),
    ClickedCopyJoinLink: ($) =>
      $.run(CopyJoinLinkCmd.make()),
    ToggledResetDialog: ($, { open }) =>
      $.evolve({ resetDialogOpen: open }),
    ToggledReseedDialog: ($, { open }) =>
      $.evolve({ reseedDialogOpen: open }),
    SelectedFilter: ($, { filter }) =>
      $.evolve({ filter }),
    ToggledTrackMenu: ($, { open }) =>
      $.evolve({ trackMenuOpen: open }),
    SelectedTrack: ($, { trackId }) =>
      $.evolve({ trackMenuOpen: false }).run(
        SetTrackCmd.make({ user: $.props.user, trackId })
      ),
    ActionSucceeded: ($, { title, description }) =>
      $.send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: {
          id: `lobby-ok-${title}`,
          title,
          ...(description !== null ? { description } : {}),
          type: "success",
          timeout: 3200
        }
      }),
    ActionFailed: ($, { title, description }) =>
      $.send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: {
          id: `lobby-err-${title}`,
          title,
          description,
          type: "error",
          priority: "high",
          timeout: 5000
        }
      })
  },
  view: (h, model) => {
    const horses = sortByNumber(h.props.horses)
    const claimed = countClaimedHorses(horses)
    const total = horses.length
    const allSelected = areAllHorsesSelected(horses)
    const myHorseId = findUserHorseId(horses, h.props.user)
    const pct = total > 0 ? Math.round((claimed / total) * 100) : 0
    const isBusy =
      h.isRunning(ClaimHorseCmd) ||
      h.isRunning(ReleaseHorseCmd) ||
      h.isRunning(FillWithCpuCmd) ||
      h.isRunning(SeedHorsesCmd) ||
      h.isRunning(ResetGatesCmd)
    const nextFieldSize: 8 | 10 = total === 10 ? 8 : 10

    const filterHorses = (tab: FilterTab) => {
      if (tab === "open") return horses.filter((horse) => horse.player === null)
      if (tab === "claimed") return horses.filter((horse) => horse.player !== null)
      return horses
    }

    return h.div.class("page-container").children(
      h.div.class("lobby-hero").children(
        h.div(
          h.div.class("lobby-eyebrow").children("Starting Gate · Paddock Lobby"),
          h.h1.class("lobby-title").children("Choose Your Thoroughbred"),
          h.p.class("lobby-sub").children(
            "Tap any open gate to claim your mount. Once all gates are filled, phones switch to Whip Controls while the Race Track opens on the big screen."
          )
        ),
        TrackSelector(h, {
          key: "lobby-track-select",
          open: model.trackMenuOpen,
          value: h.props.trackId,
          disabled: h.isRunning(SetTrackCmd),
          onOpenChange: (open) => LobbyViewMessage.ToggledTrackMenu({ open }),
          onSelectTrack: (trackId) => LobbyViewMessage.SelectedTrack({ trackId })
        })
      ),
      allSelected && myHorseId === null
        ? h.div.class("all-claimed-banner").children(
          h.div(
            h.strong("All gates are claimed! "),
            h.span("The race is underway or ready to launch on the big screen.")
          ),
          h.a.class("btn btn-primary btn-sm").attr("href", AppRoute.RaceTrack.href()).children(
            "Watch Live Race"
          )
        )
        : null,
      h.div.class("lobby-toolbar").children(
        h.div.class("lobby-status-card").children(
          Progress(h, {
            props: {
              value: pct,
              valueText: `${claimed} of ${total} gates claimed`
            },
            view: (progress) =>
              progress.root(h.div.class("progress")).children(
                h.div.class("progress-head").children(
                  progress.label(h.span).children("Starting Gate Readiness"),
                  progress.value(h.span.class("progress-value")).children(
                    `${claimed} / ${total} claimed`
                  )
                ),
                progress.track(h.div.class("progress-track")).children(
                  progress.indicator(h.div.class("progress-indicator"))
                )
              )
          })
        ),
        h.div.class("lobby-host-actions").children(
          Button(h, {
            onPress: LobbyViewMessage.ClickedCopyJoinLink()
          })
            .class("btn btn-secondary btn-sm")
            .children("Copy Join Link"),
          total > 0
            ? ConfirmActionDialog(h, {
              key: "lobby-reseed-dialog",
              open: model.reseedDialogOpen,
              triggerLabel: `Switch to ${nextFieldSize} Horses`,
              triggerClass: "btn btn-secondary btn-sm",
              triggerDisabled: isBusy,
              title: `Reseed as a ${nextFieldSize}-horse field?`,
              description: `This replaces the current starting gates with a fresh ${nextFieldSize}-horse Derby Day field and clears existing gate claims.`,
              confirmLabel: `Load ${nextFieldSize} Horses`,
              onOpenChange: (open) => LobbyViewMessage.ToggledReseedDialog({ open }),
              onConfirm: () => LobbyViewMessage.ClickedSeedField({ count: nextFieldSize })
            })
            : null,
          claimed > 0
            ? ConfirmActionDialog(h, {
              key: "lobby-reset-dialog",
              open: model.resetDialogOpen,
              triggerLabel: "Reset Gates",
              triggerClass: "btn btn-ghost-dark btn-sm",
              triggerDisabled: isBusy,
              title: "Clear all claimed gates?",
              description: "This releases every player and CPU mount so the lobby starts fresh.",
              confirmLabel: "Reset Gates",
              onOpenChange: (open) => LobbyViewMessage.ToggledResetDialog({ open }),
              onConfirm: () => LobbyViewMessage.ClickedResetGates()
            })
            : null
        )
      ),
      total === 0
        ? h.div.class("empty-state-card").children(
          h.h2("No horses in the starting gates yet"),
          h.p("Seed a fresh classic field into the paddock to kick off your first Derby Day race."),
          h.div.class("empty-state-actions").children(
            Button(h, {
              props: { disabled: isBusy },
              onPress: LobbyViewMessage.ClickedSeedField({ count: 8 })
            }).class("btn btn-primary").children("Seed 8-Horse Derby Field"),
            Button(h, {
              props: { disabled: isBusy },
              onPress: LobbyViewMessage.ClickedSeedField({ count: 10 })
            }).class("btn btn-brass").children("Seed 10-Horse Full Gate")
          )
        )
        : FilterTabs(h, {
          key: "lobby-filter-tabs",
          props: {
            value: model.filter,
            tabs: filterTabItems.map(({ value }) => ({ value }))
          },
          onEmit: {
            Selected: ({ value }) => LobbyViewMessage.SelectedFilter({ filter: value })
          },
          view: (parts) =>
            parts.root(h.div.class("tabs")).children(
              h.div.class("lobby-controls-row").children(
                parts.list(h.div.class("tabs-list")).children(
                  filterTabItems.map(({ value, label }) =>
                    parts.tab({ element: h.button.class("tabs-tab"), value }).children(label)
                  )
                ),
                h.span.class("field-desc").children(
                  myHorseId ? "Click your highlighted card to release your gate." : "Click any open gate to claim."
                )
              ),
              filterTabItems.map(({ value }) =>
                parts.panel({ element: h.div.class("tabs-panel"), value })?.children(
                  (() => {
                    const list = filterHorses(value)
                    if (list.length === 0) {
                      return h.div.class("empty-state-card").children(
                        h.p(
                          value === "open"
                            ? "Every gate is claimed — time to race!"
                            : "No horses claimed yet. Pick an open gate above."
                        )
                      )
                    }
                    return h.div.class("horse-grid").children(
                      list.map((horse) =>
                        HorseCard(h, {
                          horse,
                          user: h.props.user,
                          disabled: isBusy,
                          onSelect: (selected) => LobbyViewMessage.ClickedHorse({ horseId: selected.id })
                        })
                      )
                    )
                  })()
                )
              )
            )
        }),
      total > 0
        ? h.div.class("lobby-footer-bar").children(
          h.div.class("lobby-footer-copy").children(
            h.strong(
              allSelected
                ? "Field is full and ready to run!"
                : `${total - claimed} open gate${total - claimed === 1 ? "" : "s"} remaining`
            ),
            h.span(
              allSelected
                ? "Open Race Track on the shared screen to start the countdown."
                : "Fill remaining gates with smart CPU jockeys to start immediately."
            )
          ),
          h.div.class("lobby-footer-actions").children(
            Button(h, {
              props: {
                disabled: isBusy || allSelected,
                focusableWhenDisabled: true
              },
              onPress: LobbyViewMessage.ClickedStartWithCpu()
            })
              .class("btn btn-brass btn-lg")
              .children(
                h.isRunning(FillWithCpuCmd)
                  ? "Loading gates…"
                  : "Fill Empty Gates with CPU & Start Race"
              ),
            h.a
              .class("btn btn-secondary btn-lg")
              .attr("href", AppRoute.RaceTrack.href())
              .children("Open Race Track")
          )
        )
        : null
    )
  }
})

export const LobbyView = LobbyViewNoDeps.pipe(
  Component.provide(LobbyViewCommandsLayer)
)
