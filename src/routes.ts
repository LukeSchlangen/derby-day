import { Route } from "effect/ui"

export const AppRoute = Route.union({
  Player: Route.make("/"),
  RaceTrack: Route.make("/racetrack"),
  History: Route.make("/history"),
  NotFound: Route.make("/*")
})
export type AppRoute = typeof AppRoute.Type
