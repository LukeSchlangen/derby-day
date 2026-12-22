import { getTrackVenue, type TrackId } from "#domain/Track"
import type { Html } from "effect/ui/html"

export const TrackBackground = <M>(
  h: Html.H<M>,
  options: {
    readonly trackId: TrackId
    readonly scrolling?: "none" | "slow" | "race"
    readonly className?: string
  }
) => {
  const venue = getTrackVenue(options.trackId)
  const scrollClass = options.scrolling === "race"
    ? "track-backdrop-strip is-scrolling"
    : options.scrolling === "slow"
    ? "track-backdrop-strip is-scrolling-slow"
    : "track-backdrop-strip"

  return h.div
    .class("track-backdrop", options.className)
    .attr("aria-hidden", "true")
    .children(
      h.div.class(scrollClass).children(
        h.img
          .class("track-backdrop-tile")
          .attr("src", venue.imagePath)
          .attr("alt", "")
          .attr("decoding", "async"),
        h.img
          .class("track-backdrop-tile")
          .attr("src", venue.imagePath)
          .attr("alt", "")
          .attr("decoding", "async")
      )
    )
}
