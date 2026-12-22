import { AuthProvider, AuthProviderMessage } from "#auth/AuthProvider"
import { AppUser, getUserInitials } from "#domain/Player"
import { AppRoute } from "#routes"
import { SoundProvider, SoundProviderMessage } from "#sound/SoundProvider"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Avatar, Button, Switch } from "effect/ui/kit"
import { HowToPlayDialog } from "./HowToPlayDialog.ts"

const AppHeaderMessage = UiSchema.TaggedEnum({
  ClickedSignOut: {},
  ToggledSound: {}
})

export const AppHeader = Html.component({
  name: "AppHeader",
  props: Schema.Struct({
    route: AppRoute,
    user: AppUser
  }),
  model: Schema.Null,
  message: AppHeaderMessage,
  reads: { sound: SoundProvider }
}).make({
  init: () => null,
  update: {
    ClickedSignOut: ($) => $.send(AuthProvider, AuthProviderMessage.RequestedSignOut()),
    ToggledSound: ($) => $.send(SoundProvider, SoundProviderMessage.ToggledMute())
  },
  view: (h) => {
    const { route, user } = h.props
    const typedUser: AppUser = user
    const soundOn = !h.reads.sound.muted

    return h.header.class("app-header").children(
      h.div.class("app-header-inner").children(
        h.a
          .class("brand-link")
          .attr("href", AppRoute.Player.href())
          .children(
            h.span.class("brand-crest").attr("aria-hidden", "true").children("D"),
            h.span("Derby Day")
          ),
        h.nav.class("header-nav").attr("aria-label", "Primary").children(
          h.a
            .class("nav-link")
            .attr("href", AppRoute.Player.href())
            .attr("aria-current", route._tag === "Player" ? "page" : undefined)
            .children("Paddock / Whip"),
          h.a
            .class("nav-link")
            .attr("href", AppRoute.RaceTrack.href())
            .attr("aria-current", route._tag === "RaceTrack" ? "page" : undefined)
            .children("Race Track"),
          h.a
            .class("nav-link")
            .attr("href", AppRoute.History.href())
            .attr("aria-current", route._tag === "History" ? "page" : undefined)
            .children("History")
        ),
        h.div.class("header-actions").children(
          typedUser.mode === "demo"
            ? h.span.class("demo-chip").children("Demo Mode")
            : null,
          Switch(h, {
            props: { checked: soundOn },
            onToggle: () => AppHeaderMessage.ToggledSound(),
            view: (parts) =>
              h.label.class("switch-control").children(
                parts.root(h.button.class("switch-track").attr("aria-label", soundOn ? "Mute sound" : "Unmute sound")).children(
                  parts.thumb(h.span.class("switch-thumb"))
                ),
                h.span.class("sound-label-text").children(soundOn ? "Sound" : "Muted")
              )
          }),
          HowToPlayDialog(h, {}),
          h.span.class("user-pill").children(
            Avatar(h, {
              key: "header-avatar",
              props: { src: typedUser.photoUrl ?? "" },
              view: (avatar) =>
                avatar.root(h.span.class("avatar")).children(
                  avatar.image(h.img.class("avatar-img").attr("alt", typedUser.name)),
                  avatar.fallback(h.span.class("avatar-fallback"))?.children(
                    getUserInitials(typedUser.name)
                  )
                )
            }),
            h.span.class("user-pill-name").children(typedUser.name)
          ),
          Button(h, {
            onPress: AppHeaderMessage.ClickedSignOut()
          })
            .class("btn btn-ghost btn-sm")
            .children("Sign out")
        )
      )
    )
  }
})
