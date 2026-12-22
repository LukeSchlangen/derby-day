import { Effect, Schema } from "effect"
import { Command, Component, UiSchema } from "effect/ui"

const MUTE_STORAGE_KEY = "derby-day:muted"

const readStoredMuted = (): boolean => {
  if (typeof window === "undefined") return false
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === "true"
  } catch {
    return false
  }
}

export const SoundProviderMessage = UiSchema.TaggedEnum({
  ToggledMute: {},
  SetMuted: { muted: Schema.Boolean }
})

const SaveMutePrefCmd = Command.make(
  "sound/SaveMutePref",
  { args: { muted: Schema.Boolean } },
  ({ muted }) =>
    Effect.sync(() => {
      if (typeof window === "undefined") return
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, String(muted))
      } catch {
        // Ignore storage errors in restricted environments
      }
    })
)

export const SoundProvider = Component.define({
  name: "SoundProvider",
  model: Schema.Struct({ muted: Schema.Boolean }),
  message: SoundProviderMessage,
  shares: {
    value: ({ model }) => model,
    receives: ["ToggledMute", "SetMuted"]
  }
}).make({
  init: () => ({ muted: readStoredMuted() }),
  update: {
    ToggledMute: ($) => {
      const next = !$.model.muted
      return $.evolve({ muted: next }).run(SaveMutePrefCmd.make({ muted: next }).pipe(Command.asNoop))
    },
    SetMuted: ($, { muted }) =>
      $.evolve({ muted }).run(SaveMutePrefCmd.make({ muted }).pipe(Command.asNoop))
  }
})
