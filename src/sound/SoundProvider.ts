import { Schema } from "effect"
import { Component, UiSchema } from "effect/ui"

export const SoundProviderMessage = UiSchema.TaggedEnum({
  ToggledMute: {},
  SetMuted: { muted: Schema.Boolean }
})

export const SoundProvider = Component.define({
  name: "SoundProvider",
  model: Schema.Struct({ muted: Schema.Boolean }),
  message: SoundProviderMessage,
  shares: {
    value: ({ model }) => model,
    receives: ["ToggledMute", "SetMuted"]
  }
}).make({
  init: () => ({ muted: false }),
  update: {
    ToggledMute: ($) => $.evolve({ muted: (muted) => !muted }),
    SetMuted: ($, { muted }) => $.evolve({ muted })
  }
})
