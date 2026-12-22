import { AuthProvider, AuthProviderMessage } from "#auth/AuthProvider"
import { TrackBackground } from "#components/TrackBackground"
import { Schema } from "effect"
import { Head, UiSchema } from "effect/ui"
import { Html, HtmlHead } from "effect/ui/html"
import { Button, Field, Input, Separator } from "effect/ui/kit"

export const LoginPageMessage = UiSchema.TaggedEnum({
  ClickedGoogleSignIn: {},
  UpdatedDemoName: { name: Schema.String },
  SubmittedDemoForm: {},
  ClickedDismissError: {}
})

export const LoginPage = Html.component({
  name: "LoginPage",
  model: Schema.Struct({ demoName: Schema.String }),
  message: LoginPageMessage,
  reads: { auth: AuthProvider }
}).make({
  init: () => ({ demoName: "" }),
  update: {
    ClickedGoogleSignIn: ($) =>
      $.send(AuthProvider, AuthProviderMessage.RequestedGoogleSignIn()),
    UpdatedDemoName: ($, { name }) =>
      $.evolve({ demoName: name }),
    SubmittedDemoForm: ($) =>
      $.send(AuthProvider, AuthProviderMessage.RequestedDemoSignIn({ name: $.model.demoName })),
    ClickedDismissError: ($) =>
      $.send(AuthProvider, AuthProviderMessage.ClearedAuthError())
  },
  head: () => [
    Head.title("Sign In"),
    HtmlHead.meta({
      name: "description",
      content: "Sign in with Google or launch instant Demo Mode to play Derby Day."
    })
  ],
  view: (h, model) => {
    const { auth } = h.reads
    return h.div.class("login-page").children(
      h.div.class("login-backdrop-wrap").children(
        TrackBackground(h, { trackId: "turf-day", scrolling: "slow" })
      ),
      h.div.class("login-scrim").attr("aria-hidden", "true"),
      h.section.class("login-card").attr("aria-labelledby", "login-heading").children(
        h.div.class("login-hero").children(
          h.span.class("login-crest-lg").attr("aria-hidden", "true").children("D"),
          h.h1.id("login-heading").class("login-title").children("Derby Day"),
          h.p.class("login-subtitle").children(
            "Live multiplayer horse racing. Claim your thoroughbred, manage stamina, and thunder down the stretch."
          )
        ),
        h.div.class("login-features").children(
          h.div.class("login-feature-item").children(
            h.strong("Phone Pad"),
            h.span("Pick & whip live")
          ),
          h.div.class("login-feature-item").children(
            h.strong("Big Screen"),
            h.span("Broadcast track")
          ),
          h.div.class("login-feature-item").children(
            h.strong("8 Venues"),
            h.span("Turf & dirt stakes")
          )
        ),
        auth.error !== null
          ? h.div.class("alert-banner").attr("role", "alert").children(auth.error)
          : null,
        Button(h, {
          props: {
            disabled: auth.isSigningIn,
            focusableWhenDisabled: true
          },
          onPress: LoginPageMessage.ClickedGoogleSignIn()
        })
          .class("btn btn-google btn-lg")
          .children(auth.isSigningIn ? "Signing in…" : "Sign in with Google"),
        h.div.class("login-divider").children(
          Separator(h, {}),
          h.span("or play instantly"),
          Separator(h, {})
        ),
        h.form
          .class("demo-form")
          .on("submit", () => LoginPageMessage.SubmittedDemoForm())
          .children(
            Field(h, {
              key: "demo-jockey-name",
              view: (field) =>
                field.root(h.div.class("field")).children(
                  field.label(h.label.class("field-label")).children("Jockey name (optional)"),
                  Input(h, {
                    element: field.control(
                      h.input
                        .class("field-input")
                        .attr("placeholder", "Guest Jockey")
                        .attr("autocomplete", "nickname")
                        .attr("maxlength", "40")
                    ),
                    props: { value: model.demoName },
                    onUpdate: ({ value }) => LoginPageMessage.UpdatedDemoName({ name: value })
                  })
                )
            }),
            Button(h, {
              props: {
                type: "submit",
                disabled: auth.isSigningIn,
                focusableWhenDisabled: true
              }
            })
              .class("btn btn-brass btn-lg")
              .children("Enter Demo Paddock")
          )
      )
    )
  }
})
