import { AuthProvider, AuthProviderCommandsLayer } from "#auth/AuthProvider"
import { AppHeader } from "#components/AppHeader"
import { SoundProvider } from "#sound/SoundProvider"
import { Schema } from "effect"
import { Component, Head, Router, UiSchema } from "effect/ui"
import { Html, HtmlHead, HtmlSubscription } from "effect/ui/html"
import { Toaster, ToasterRelay, ToastProvider } from "effect/ui/kit"
import { HistoryPage } from "./pages/HistoryPage.ts"
import { LoginPage } from "./pages/LoginPage.ts"
import { NotFoundPage } from "./pages/NotFoundPage.ts"
import { PlayerPage } from "./pages/PlayerPage.ts"
import { RaceTrackPage } from "./pages/RaceTrackPage.ts"
import { AppRoute } from "./routes.ts"

const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  ConnectivityChanged: { online: Schema.Boolean }
})

const AppContent = Html.component({
  name: "DerbyAppContent",
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute, online: Schema.Boolean }),
  message: AppMessage,
  reads: { auth: AuthProvider }
}).make({
  init: ($) => ({ route: $.props.route, online: true }),
  update: {
    ChangedRoute: ($, { route }) => $.evolve({ route }),
    ConnectivityChanged: ($, { online }) => $.evolve({ online })
  },
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route })),
    HtmlSubscription.onConnectivity((online) => AppMessage.ConnectivityChanged({ online }))
  ],
  head: () => [
    Head.titleTemplate((title) => `${title} · Derby Day`),
    HtmlHead.lang("en")
  ],
  view: (h, { route, online }) => {
    const authState = h.reads.auth.auth

    if (authState._tag === "Loading") {
      return h.div.class("page-loading").attr("role", "status").children(
        h.div.class("spinner").attr("aria-hidden", "true"),
        h.p("Opening the paddock gates…")
      )
    }

    if (authState._tag === "SignedOut") {
      return LoginPage(h, { key: "login" })
    }

    const { user } = authState
    return h.div.class("app-shell").children(
      AppHeader(h, { key: "app-header", props: { route, user } }),
      !online && user.mode === "firebase"
        ? h.div.class("offline-banner").attr("role", "status").children(
          "You are offline — live paddock updates will resume automatically when your connection returns."
        )
        : null,
      h.main.class("page-main").children(
        AppRoute.match(route, {
          Player: (r) => PlayerPage(h, { key: AppRoute.printPath(r), props: { user } }),
          RaceTrack: (r) => RaceTrackPage(h, { key: AppRoute.printPath(r), props: { user } }),
          History: (r) => HistoryPage(h, { key: AppRoute.printPath(r), props: { user } }),
          NotFound: (r) => NotFoundPage(h, { key: AppRoute.printPath(r) })
        })
      )
    )
  }
})

const AppShell = Html.component({
  name: "DerbyDayApp",
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    ToastProvider(h, {
      props: { limit: 3, swipeDirections: ["right"] },
      view: (toastProvider) =>
        h.div(
          AppContent(h, { props: { route: h.props.route } }),
          ToasterRelay(h, {}),
          toastProvider.viewport(h.div.class("toast-viewport")).children(
            toastProvider.toasts.map((toast) =>
              toastProvider.root({ element: h.div.class("toast"), toast }).children(
                h.div.class("toast-body").children(
                  toastProvider.title({ element: h.strong.class("toast-title"), toast }).children(toast.title),
                  toast.description !== undefined
                    ? toastProvider.description({ element: h.p.class("toast-desc"), toast }).children(toast.description)
                    : null
                ),
                toastProvider.close({
                  element: h.button.class("toast-close").attr("aria-label", "Dismiss notification"),
                  toast
                }).children("×")
              )
            )
          )
        )
    })
})

export const App = AppShell.pipe(
  Component.provide([AuthProvider, AuthProviderCommandsLayer, SoundProvider, Toaster.layer])
)
