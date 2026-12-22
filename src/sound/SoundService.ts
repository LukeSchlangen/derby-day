import { Context, Effect, Layer } from "effect"

const getAudioContext = (): AudioContext | null => {
  if (typeof window === "undefined") return null
  try {
    const ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!ctor) return null
    return new ctor()
  } catch {
    return null
  }
}

let sharedCtx: AudioContext | null = null

const ensureCtx = (): AudioContext | null => {
  if (!sharedCtx) {
    sharedCtx = getAudioContext()
  }
  if (sharedCtx && sharedCtx.state === "suspended") {
    sharedCtx.resume().catch(() => {})
  }
  return sharedCtx
}

const playTone = (
  freq: number,
  durationSec: number,
  startOffsetSec = 0,
  type: OscillatorType = "triangle",
  gainPeak = 0.08
) => {
  const ctx = ensureCtx()
  if (!ctx) return
  try {
    const now = ctx.currentTime + startOffsetSec
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + durationSec + 0.02)
  } catch {
    // Ignore audio playback restrictions
  }
}

const playWhipCrackFx = () => {
  const ctx = ensureCtx()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const bufferSize = Math.floor(ctx.sampleRate * 0.09)
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.18))
    }
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = "bandpass"
    filter.frequency.setValueAtTime(2100, now)
    filter.frequency.exponentialRampToValueAtTime(650, now + 0.085)
    filter.Q.value = 1.4
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.16, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
    noise.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    noise.start(now)
  } catch {
    // Ignore audio restrictions
  }
}

export class SoundService extends Context.Service<SoundService, {
  readonly playCallToPost: Effect.Effect<void>
  readonly playGateBell: Effect.Effect<void>
  readonly playWhipCrack: Effect.Effect<void>
  readonly playFinishFanfare: Effect.Effect<void>
  readonly playClaimChime: Effect.Effect<void>
}>()("derby/SoundService") {
  static readonly layerLive = Layer.succeed(SoundService, {
    playCallToPost: Effect.sync(() => {
      // Classic short bugle motif
      playTone(392.0, 0.14, 0.0, "sawtooth", 0.04)
      playTone(523.25, 0.14, 0.15, "sawtooth", 0.045)
      playTone(659.25, 0.16, 0.30, "sawtooth", 0.05)
      playTone(783.99, 0.34, 0.48, "sawtooth", 0.055)
    }),
    playGateBell: Effect.sync(() => {
      playTone(880, 0.16, 0.0, "sine", 0.09)
      playTone(1320, 0.28, 0.03, "triangle", 0.07)
      playTone(880, 0.16, 0.18, "sine", 0.09)
    }),
    playWhipCrack: Effect.sync(() => {
      playWhipCrackFx()
    }),
    playFinishFanfare: Effect.sync(() => {
      playTone(523.25, 0.16, 0.0, "triangle", 0.07)
      playTone(659.25, 0.16, 0.12, "triangle", 0.07)
      playTone(783.99, 0.18, 0.24, "triangle", 0.08)
      playTone(1046.5, 0.55, 0.38, "triangle", 0.09)
    }),
    playClaimChime: Effect.sync(() => {
      playTone(587.33, 0.09, 0.0, "sine", 0.05)
      playTone(880.0, 0.16, 0.07, "sine", 0.055)
    })
  })

  static readonly layerNoop = Layer.succeed(SoundService, {
    playCallToPost: Effect.void,
    playGateBell: Effect.void,
    playWhipCrack: Effect.void,
    playFinishFanfare: Effect.void,
    playClaimChime: Effect.void
  })
}
