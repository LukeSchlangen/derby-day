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
          .children(
            h.svg
              .class("google-icon")
              .attrs({
                viewBox: "0 0 24 24",
                width: "20",
                height: "20",
                "aria-hidden": "true"
              })
              .children(
                h.path.attrs({
                  fill: "#4285F4",
                  d: "M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                }),
                h.path.attrs({
                  fill: "#34A853",
                  d: "M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                }),
                h.path.attrs({
                  fill: "#FBBC05",
                  d: "M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                }),
                h.path.attrs({
                  fill: "#EA4335",
                  d: "M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                })
              ),
            h.span(auth.isSigningIn ? "Signing in…" : "Sign in with Google")
          ),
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
