import { AuthService } from "#auth/AuthService"
import { DerbyService } from "#derby/services/DerbyService"
import { SoundService } from "#sound/SoundService"
import { assert, layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { Router } from "effect/ui"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { App } from "./App.ts"
import { AppRoute } from "./routes.ts"

const AppTestLayer = Layer.mergeAll(
  Router.memory({
    routes: AppRoute,
    url: AppRoute.Player.href()
  }),
  AuthService.layerMemory(null),
  DerbyService.layerMemory(),
  SoundService.layerNoop
).pipe(Layer.provideMerge(TestHost.layer()))

layer(AppTestLayer, { buildPerTest: true })("App (Play)", (it) => {
  it.effect("signs into Demo Mode, claims a horse, starts race, whips with stamina recovery, and views History", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))

      // 1. Starts signed out on Login screen
      yield* play.expect(HtmlLocator.role("heading", { name: "Derby Day" })).toExist()
      yield* play.type(HtmlLocator.role("textbox", { name: "Jockey name (optional)" }), "Taylor Quick")
      yield* play.click(HtmlLocator.role("button", { name: "Enter Demo Paddock" }))

      // 2. Enters Paddock Lobby, claims Gate #1, fills remaining gates with CPU
      yield* play.expect(HtmlLocator.role("heading", { name: "Choose Your Thoroughbred" })).toExist()
      yield* play.click(HtmlLocator.role("button", { name: /Midnight Monarch.*open gate/i }))
      yield* play.click(HtmlLocator.role("button", { name: "Fill Empty Gates with CPU & Start Race" }))

      // 3. Transitions automatically to Whip Controller
      yield* play.expect(HtmlLocator.role("button", { name: "Whip Midnight Monarch" })).toExist()
      const meter = HtmlLocator.role("meter")
      yield* play.expect(meter).toHaveAttribute("aria-valuenow", "75")
      yield* play.click(HtmlLocator.role("button", { name: "Whip Midnight Monarch" }))
      yield* play.expect(meter).toHaveAttribute("aria-valuenow", "67")

      // 4. Advance TestClock 500ms -> 5 recovery ticks (+3.75 => 71 rounded)
      yield* TestClock.adjust("500 millis")
      yield* play.expect(meter).toHaveAttribute("aria-valuenow", "71")

      // 5. Navigate to Race Track, verify 3-2-1 countdown transitions to AND THEY'RE OFF!
      const router = yield* Router.Router
      yield* router.navigate(AppRoute.RaceTrack.href())
      yield* play.expect(Locator.text("Riders to the Gate")).toExist()
      yield* play.expect(Locator.text("3")).toExist()
      yield* TestClock.adjust("3 seconds")
      yield* play.expect(Locator.text("AND THEY'RE OFF!")).toExist()

      // 6. Navigate to History and verify tabs render pre-seeded records
      yield* router.navigate(AppRoute.History.href())
      yield* play.expect(HtmlLocator.role("heading", { name: "Race History & Standings" })).toExist()
      yield* play.click(HtmlLocator.role("tab", { name: "Horses" }))
      assert.strictEqual(play.root.head().title, "Race History · Derby Day")
    }))
})
