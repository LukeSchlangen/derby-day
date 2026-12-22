import { Schema } from "effect"
import { type Horse, sortByNumber } from "./Horse.ts"
import { isComputerPlayer, Player } from "./Player.ts"

export const INITIAL_STAMINA = 75
export const WHIP_COST = 8
export const RECOVER_PER_100MS = 0.75
export const FAST_WHIP_THRESHOLD = 12
export const COUNTDOWN_SECONDS = 3
export const AUTO_RESET_SECONDS = 10

export const RacePhase = Schema.Literals(["Countdown", "Running", "Finished"])
export type RacePhase = typeof RacePhase.Type

export const RaceRunner = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  number: Schema.Number,
  player: Schema.NullOr(Player),
  percentLeft: Schema.Number,
  speed: Schema.Number,
  whip: Schema.Number,
  finishPlace: Schema.NullOr(Schema.Number),
  finishTimeMs: Schema.NullOr(Schema.Number),
  whipCount: Schema.Number,
  lastWhipAtMs: Schema.NullOr(Schema.Number)
})
export type RaceRunner = typeof RaceRunner.Type

export const WhipEvent = Schema.Struct({
  horseId: Schema.String,
  power: Schema.Number,
  receivedAtMs: Schema.Number
})
export type WhipEvent = typeof WhipEvent.Type

export const clampStamina = (power: number): number =>
  Math.max(0, Math.min(100, Number.isFinite(power) ? power : 0))

export const applyWhipStamina = (power: number): number =>
  clampStamina(power - WHIP_COST)

export const recoverStamina = (power: number): number =>
  clampStamina(power + RECOVER_PER_100MS)

export type StaminaTier = "surge" | "strong" | "low"

export const staminaTier = (power: number): StaminaTier => {
  if (power >= 65) return "surge"
  if (power >= 30) return "strong"
  return "low"
}

export const staminaLabel = (power: number): string => {
  const tier = staminaTier(power)
  if (tier === "surge") return "POWER SURGE"
  if (tier === "strong") return "READY"
  return "WINDED"
}

export const createRunnersFromHorses = (
  horses: ReadonlyArray<Horse>
): ReadonlyArray<RaceRunner> =>
  sortByNumber(horses).map((horse) => ({
    id: horse.id,
    name: horse.name,
    number: horse.number,
    player: horse.player,
    percentLeft: 0,
    speed: 0.145,
    whip: 0,
    finishPlace: null,
    finishTimeMs: null,
    whipCount: 0,
    lastWhipAtMs: null
  }))

export const applyWhipToRunners = (
  runners: ReadonlyArray<RaceRunner>,
  horseId: string,
  power: number,
  nowMs: number
): ReadonlyArray<RaceRunner> => {
  const safePower = clampStamina(power)
  return runners.map((runner) => {
    if (runner.id !== horseId || runner.finishPlace !== null) {
      return runner
    }
    return {
      ...runner,
      whip: Math.max(runner.whip, safePower),
      whipCount: runner.whipCount + 1,
      lastWhipAtMs: nowMs
    }
  })
}

export const stepRaceFrame = (
  runners: ReadonlyArray<RaceRunner>,
  deltaMs: number,
  elapsedMs: number,
  randomFn: () => number = Math.random
): ReadonlyArray<RaceRunner> => {
  const cappedDelta = Math.max(0, Math.min(deltaMs, 50))
  const dt = cappedDelta / 30

  if (dt === 0) {
    return runners
  }

  let nextPlace = runners.reduce((max, runner) => {
    if (runner.finishPlace !== null && runner.finishPlace > max) {
      return runner.finishPlace
    }
    return max
  }, 0) + 1

  const newlyFinished: Array<{ index: number; overshoot: number }> = []

  const advanced = runners.map((runner, index) => {
    if (runner.finishPlace !== null) {
      return {
        ...runner,
        whip: Math.max(0, runner.whip - 1.25 * dt)
      }
    }

    // Fair CPU jockey AI pacing: rhythmic burst opportunities create close finishes
    let effectiveWhip = runner.whip
    let nextWhipCount = runner.whipCount
    let nextLastWhipAtMs = runner.lastWhipAtMs
    if (isComputerPlayer(runner.player)) {
      const burstChance = 0.045 * dt
      if (randomFn() < burstChance) {
        const cpuPower = 48 + randomFn() * 44
        effectiveWhip = Math.max(effectiveWhip, cpuPower)
        nextWhipCount = runner.whipCount + 1
        nextLastWhipAtMs = elapsedMs
      }
    }

    const baseStep = runner.speed * dt
    const whipBoost = effectiveWhip * 0.00165 * (0.65 + randomFn() * 0.7) * dt
    const microJitter = (randomFn() * 0.03) * dt
    const nextPercent = runner.percentLeft + baseStep + whipBoost + microJitter
    const nextWhip = Math.max(0, effectiveWhip - 1.45 * dt)

    if (nextPercent >= 100) {
      newlyFinished.push({ index, overshoot: nextPercent - 100 })
    }

    return {
      ...runner,
      percentLeft: Math.min(nextPercent, 100),
      whip: nextWhip,
      whipCount: nextWhipCount,
      lastWhipAtMs: nextLastWhipAtMs
    }
  })

  if (newlyFinished.length === 0) {
    return advanced
  }

  // Exact overshoot tie-breaking so every finisher gets a unique sequential place (1..N)
  newlyFinished.sort((a, b) => b.overshoot - a.overshoot || a.index - b.index)

  const result = [...advanced]
  for (const entry of newlyFinished) {
    const runner = result[entry.index]!
    result[entry.index] = {
      ...runner,
      percentLeft: 100,
      finishPlace: nextPlace,
      finishTimeMs: Math.round(elapsedMs)
    }
    nextPlace += 1
  }

  return result
}

export const isRaceComplete = (runners: ReadonlyArray<RaceRunner>): boolean =>
  runners.length > 0 && runners.every((runner) => runner.finishPlace !== null)

export const sortRunnersByPosition = (
  runners: ReadonlyArray<RaceRunner>
): ReadonlyArray<RaceRunner> =>
  [...runners].sort((a, b) => {
    const aFinished = a.finishPlace !== null
    const bFinished = b.finishPlace !== null
    if (aFinished && bFinished) {
      return a.finishPlace! - b.finishPlace!
    }
    if (aFinished) return -1
    if (bFinished) return 1
    return b.percentLeft - a.percentLeft || a.number - b.number
  })

export const formatRaceTime = (ms: number | null): string => {
  if (ms === null || !Number.isFinite(ms)) return "--.--s"
  return `${(Math.max(0, ms) / 1000).toFixed(2)}s`
}

export const formatSplitMargin = (
  runnerTimeMs: number | null,
  winnerTimeMs: number | null
): string => {
  if (runnerTimeMs === null || winnerTimeMs === null) return ""
  if (!Number.isFinite(runnerTimeMs) || !Number.isFinite(winnerTimeMs)) return ""
  const deltaMs = runnerTimeMs - winnerTimeMs
  if (deltaMs <= 0) return "Winner"
  return `+${(deltaMs / 1000).toFixed(2)}s`
}

export const ordinalPlace = (place: number): string => {
  const mod100 = place % 100
  if (mod100 >= 11 && mod100 <= 13) return `${place}th`
  switch (place % 10) {
    case 1:
      return `${place}st`
    case 2:
      return `${place}nd`
    case 3:
      return `${place}rd`
    default:
      return `${place}th`
  }
}
