import "./styles/tokens.css"
import "./styles/base.css"
import "./styles/kit.css"
import "./styles/app.css"

import { AuthService } from "#auth/AuthService"
import { DerbyService } from "#derby/services/DerbyService"
import { SoundService } from "#sound/SoundService"
import { Effect, Layer } from "effect"
import { Router } from "effect/ui"
import { BrowserHost, BrowserRouter } from "effect/ui/html"
import { App } from "./App.ts"
import { AppRoute } from "./routes.ts"

export const Main = Layer.suspend(() =>
  BrowserHost.mount(App, Router.props(AppRoute), document.getElementById("root")!)
).pipe(
  Layer.provide([
    BrowserRouter.layer({ routes: AppRoute }),
    AuthService.layerLive,
    DerbyService.layerLive,
    SoundService.layerLive
  ])
)

Layer.launch(Main).pipe(Effect.runFork)
