import { LiveRaceHistory } from "#derby/queries/LiveRaceHistory"
import { JockeyAvatar } from "#components/JockeyAvatar"
import { getSilkTheme, horseProfileSrc } from "#domain/Horse"
import { AppUser } from "#domain/Player"
import { formatRaceTime, ordinalPlace } from "#domain/Race"
import {
  computeHorseLeaderboard,
  computeJockeyLeaderboard,
  formatRelativeDate
} from "#domain/RaceHistory"
import { getTrackVenue } from "#domain/Track"
import { AppRoute } from "#routes"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Component, Head, UiSchema } from "effect/ui"
import { Html, HtmlHead } from "effect/ui/html"
import { makeTabs } from "effect/ui/kit"

const HistoryTab = Schema.Literals(["races", "horses", "jockeys"])
type HistoryTab = typeof HistoryTab.Type
const HistoryTabs = makeTabs({ value: HistoryTab })

const historyTabItems: ReadonlyArray<{ readonly value: HistoryTab; readonly label: string }> = [
  { value: "races", label: "Races" },
  { value: "horses", label: "Horses" },
  { value: "jockeys", label: "Jockeys" }
]

const HistoryPageMessage = UiSchema.TaggedEnum({
  SelectedTab: { tab: HistoryTab }
})

const HistoryPageNoDeps = Html.component({
  name: "HistoryPage",
  props: Schema.Struct({ user: AppUser }),
  model: Schema.Struct({ tab: HistoryTab }),
  message: HistoryPageMessage,
  queries: {
    history: { query: LiveRaceHistory, args: ({ props }) => ({ mode: props.user.mode }) }
  }
}).make({
  init: () => ({ tab: "races" as const }),
  update: {
    SelectedTab: ($, { tab }) => $.evolve({ tab })
  },
  head: () => [
    Head.title("Race History"),
    HtmlHead.meta({
      name: "description",
      content: "Review recent Derby Day finishes, champion horses, and top jockey win rates."
    })
  ],
  view: (h, model) =>
    h.div.class("page-container").children(
      h.div.class("lobby-hero").children(
        h.div(
          h.div.class("lobby-eyebrow").children("Official Turf Archive"),
          h.h1.class("lobby-title").children("Race History & Standings"),
          h.p.class("lobby-sub").children(
            "Every photo finish recorded from Derby Day stakes — including classic archive runs."
          )
        ),
        h.a.class("btn btn-primary").attr("href", AppRoute.Player.href()).children("Back to Paddock")
      ),
      AsyncResult.match(h.queries.history, {
        onInitial: () =>
          h.div.class("empty-state-card").children(
            h.div.class("spinner").attr("aria-hidden", "true"),
            h.p("Loading race history…")
          ),
        onFailure: () =>
          h.div.class("alert-banner").attr("role", "alert").children(
            "Unable to load race history right now."
          ),
        onSuccess: ({ value: records }) => {
          if (records.length === 0) {
            return h.div.class("empty-state-card").children(
              h.h2("No finished races yet"),
              h.p("Complete your first Derby Day race to populate the official record books."),
              h.a.class("btn btn-brass").attr("href", AppRoute.Player.href()).children("Start a Race")
            )
          }

          const horseBoard = computeHorseLeaderboard(records)
          const jockeyBoard = computeJockeyLeaderboard(records)

          return HistoryTabs(h, {
            key: "history-tabs",
            props: {
              value: model.tab,
              tabs: historyTabItems.map(({ value }) => ({ value }))
            },
            onEmit: {
              Selected: ({ value }) => HistoryPageMessage.SelectedTab({ tab: value })
            },
            view: (parts) =>
              parts.root(h.div.class("tabs")).children(
                parts.list(h.div.class("tabs-list")).children(
                  historyTabItems.map(({ value, label }) =>
                    parts.tab({ element: h.button.class("tabs-tab"), value }).children(label)
                  )
                ),
                parts.panel({ element: h.div.class("tabs-panel"), value: "races" })?.children(
                  h.div.class("history-race-list").children(
                    records.map((record) => {
                      const venue = getTrackVenue(record.trackId)
                      return h.article.key(record.id).class("history-race-card").children(
                        h.div.class("history-race-head").children(
                          h.strong(venue.name),
                          h.div.class("history-race-meta").children(
                            h.span(formatRelativeDate(record.completedAt)),
                            record.durationMs > 0
                              ? h.span.class("mono").children(`· ${formatRaceTime(record.durationMs)}`)
                              : null
                          )
                        ),
                        h.div.class("history-podium-row").children(
                          record.standings.slice(0, 5).map((s) => {
                            const silk = getSilkTheme(s.horseNumber)
                            return h.span
                              .key(`${record.id}-${s.horseId}-${s.finishPlace}`)
                              .class("history-chip", s.finishPlace === 1 ? "history-chip-win" : undefined)
                              .children(
                                h.span.class("mono").children(ordinalPlace(s.finishPlace)),
                                h.span
                                  .class("silk-badge silk-badge-sm")
                                  .style({ backgroundColor: silk.cloth, color: silk.text, borderColor: silk.accent })
                                  .children(String(s.horseNumber)),
                                h.span(`${s.horseName} · ${s.playerName}`)
                              )
                          })
                        )
                      )
                    })
                  )
                ),
                parts.panel({ element: h.div.class("tabs-panel"), value: "horses" })?.children(
                  h.div.class("data-table-wrap").children(
                    h.table.class("data-table").children(
                      h.thead(
                        h.tr(
                          h.th("Rank"),
                          h.th("Thoroughbred"),
                          h.th("Wins"),
                          h.th("Podiums"),
                          h.th("Races"),
                          h.th("Win %"),
                          h.th("Best Time")
                        )
                      ),
                      h.tbody(
                        horseBoard.map((row, idx) =>
                          h.tr.key(row.key).children(
                            h.td.class("mono").children(`#${idx + 1}`),
                            h.td(
                              h.div.class("entity-cell").children(
                                h.img
                                  .attr("src", horseProfileSrc(row.horseNumber ?? idx + 1))
                                  .attr("alt", ""),
                                h.strong(row.name)
                              )
                            ),
                            h.td.class("mono").children(String(row.wins)),
                            h.td.class("mono").children(String(row.podiums)),
                            h.td.class("mono").children(String(row.races)),
                            h.td.class("mono").children(`${row.winRate}%`),
                            h.td.class("mono").children(formatRaceTime(row.bestTimeMs))
                          )
                        )
                      )
                    )
                  )
                ),
                parts.panel({ element: h.div.class("tabs-panel"), value: "jockeys" })?.children(
                  h.div.class("data-table-wrap").children(
                    h.table.class("data-table").children(
                      h.thead(
                        h.tr(
                          h.th("Rank"),
                          h.th("Jockey"),
                          h.th("Wins"),
                          h.th("Podiums"),
                          h.th("Races"),
                          h.th("Win %"),
                          h.th("Best Time")
                        )
                      ),
                      h.tbody(
                        jockeyBoard.map((row, idx) =>
                          h.tr.key(row.key).children(
                            h.td.class("mono").children(`#${idx + 1}`),
                            h.td(
                              h.div.class("entity-cell").children(
                                JockeyAvatar(h, {
                                  key: `jockey-avatar-${row.key}`,
                                  name: row.name,
                                  photoUrl: row.photoUrl ?? null,
                                  isComputer: row.isComputer === true,
                                  size: "sm"
                                }),
                                h.strong(row.name)
                              )
                            ),
                            h.td.class("mono").children(String(row.wins)),
                            h.td.class("mono").children(String(row.podiums)),
                            h.td.class("mono").children(String(row.races)),
                            h.td.class("mono").children(`${row.winRate}%`),
                            h.td.class("mono").children(formatRaceTime(row.bestTimeMs))
                          )
                        )
                      )
                    )
                  )
                )
              )
          })
        }
      })
    )
})

export const HistoryPage = HistoryPageNoDeps.pipe(
  Component.provide(LiveRaceHistory.layer)
)
