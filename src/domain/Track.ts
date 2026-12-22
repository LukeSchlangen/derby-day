import { Schema } from "effect"

export const TrackId = Schema.Literals([
  "turf-day",
  "turf-night",
  "dirt-day",
  "dirt-night",
  "alpine-day",
  "alpine-night",
  "championship-turf",
  "championship-dirt"
])
export type TrackId = typeof TrackId.Type

export const TrackSurface = Schema.Literals(["Turf", "Dirt", "Meadow"])
export type TrackSurface = typeof TrackSurface.Type

export const TimeOfDay = Schema.Literals(["Day", "Night"])
export type TimeOfDay = typeof TimeOfDay.Type

export interface TrackVenue {
  readonly id: TrackId
  readonly name: string
  readonly subtitle: string
  readonly surface: TrackSurface
  readonly timeOfDay: TimeOfDay
  readonly imagePath: string
}

export const TRACK_VENUES: ReadonlyArray<TrackVenue> = [
  {
    id: "turf-day",
    name: "Churchill Meadow",
    subtitle: "Sunlit Grandstand Turf",
    surface: "Turf",
    timeOfDay: "Day",
    imagePath: "/assets/background/background-1-1.png"
  },
  {
    id: "turf-night",
    name: "Starlight Downs",
    subtitle: "Under the Floodlights",
    surface: "Turf",
    timeOfDay: "Night",
    imagePath: "/assets/background/background-2-1.png"
  },
  {
    id: "dirt-day",
    name: "Saratoga Classic",
    subtitle: "Fast Championship Dirt",
    surface: "Dirt",
    timeOfDay: "Day",
    imagePath: "/assets/background/background-5-1.png"
  },
  {
    id: "dirt-night",
    name: "Lantern Oval",
    subtitle: "Evening Dirt Stakes",
    surface: "Dirt",
    timeOfDay: "Night",
    imagePath: "/assets/background/background-6-1.png"
  },
  {
    id: "alpine-day",
    name: "Summit Paddock",
    subtitle: "Crisp Mountain Meadow",
    surface: "Meadow",
    timeOfDay: "Day",
    imagePath: "/assets/background/background-9-1.png"
  },
  {
    id: "alpine-night",
    name: "Moonrise Ridge",
    subtitle: "Alpine Starry Straight",
    surface: "Meadow",
    timeOfDay: "Night",
    imagePath: "/assets/background/background-10-1.png"
  },
  {
    id: "championship-turf",
    name: "Royal Turf Mile",
    subtitle: "Red-and-White Championship Rails",
    surface: "Turf",
    timeOfDay: "Day",
    imagePath: "/assets/background/background-13-1.png"
  },
  {
    id: "championship-dirt",
    name: "Golden Stakes Track",
    subtitle: "High-Speed Final Dirt Strip",
    surface: "Dirt",
    timeOfDay: "Day",
    imagePath: "/assets/background/background-14-1.png"
  }
]

export const DEFAULT_TRACK_ID: TrackId = "turf-day"

export const isTrackId = (value: unknown): value is TrackId =>
  typeof value === "string" && TRACK_VENUES.some((venue) => venue.id === value)

export const getTrackVenue = (id: TrackId): TrackVenue =>
  TRACK_VENUES.find((venue) => venue.id === id) ?? TRACK_VENUES[0]!
