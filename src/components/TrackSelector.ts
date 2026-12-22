import { getTrackVenue, TRACK_VENUES, TrackId } from "#domain/Track"
import type { Html } from "effect/ui/html"
import { makeSelect } from "effect/ui/kit"

const VenueSelect = makeSelect({ value: TrackId })

const venueItems = TRACK_VENUES.map((venue) => ({
  value: venue.id,
  label: `${venue.name} · ${venue.surface} (${venue.timeOfDay})`
}))

export const TrackSelector = <M>(
  h: Html.H<M>,
  options: {
    readonly key: string
    readonly open: boolean
    readonly value: TrackId
    readonly disabled?: boolean
    readonly onOpenChange: (open: boolean) => M
    readonly onSelectTrack: (trackId: TrackId) => M
  }
) => {
  const active = getTrackVenue(options.value)
  return VenueSelect(h, {
    key: options.key,
    props: {
      open: options.open,
      value: options.value,
      items: venueItems,
      disabled: options.disabled === true,
      alignItemWithTrigger: false,
      side: "bottom",
      align: "end",
      sideOffset: 8
    },
    onEmit: {
      Picked: ({ value }) => (typeof value === "string" ? options.onSelectTrack(value) : undefined),
      RequestedOpen: () => options.onOpenChange(true),
      RequestedClose: () => options.onOpenChange(false),
      Settled: () => undefined
    },
    view: (select) =>
      h.div.class("select-wrap").children(
        select.label(h.div.class("select-label")).children("Racecourse"),
        select.trigger(h.button.class("select-trigger").attr("aria-label", "Select racecourse")).children(
          select.value(h.span).children(`${active.name} · ${active.surface}`),
          select.icon(h.span.attr("aria-hidden", "true")).children("▾")
        ),
        options.open
          ? h.div(
            select.backdrop(h.div.class("select-backdrop")),
            select.positioner(h.div.class("select-positioner")).children(
              select.popup(h.div.class("select-popup")).children(
                select.list(h.div).children(
                  TRACK_VENUES.map((venue) =>
                    select.item({ element: h.div.class("select-item"), value: venue.id }).children(
                      select.itemText(h.div).children(
                        h.span(venue.name),
                        h.span.class("select-item-meta").children(
                          `${venue.subtitle} · ${venue.surface} · ${venue.timeOfDay}`
                        )
                      ),
                      select.itemIndicator({ element: h.span, value: venue.id })?.children("✓")
                    )
                  )
                )
              )
            )
          )
          : null
      )
  })
}
