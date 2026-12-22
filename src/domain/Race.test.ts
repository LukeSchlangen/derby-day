import { createSeedField } from "#domain/Horse"
import { makeCpuPlayer } from "#domain/Player"
import {
  applyWhipStamina,
  applyWhipToRunners,
  createRunnersFromHorses,
  formatSplitMargin,
  isRaceComplete,
  recoverStamina,
  sortRunnersByPosition,
  staminaTier,
  stepRaceFrame,
  WHIP_COST
} from "#domain/Race"
import { assert, describe, it } from "@effect/vitest"

describe("Race domain", () => {
  it("clamps stamina recovery and drain and classifies tiers", () => {
    assert.strictEqual(applyWhipStamina(50), 50 - WHIP_COST)
    assert.strictEqual(applyWhipStamina(2), 0)
    assert.strictEqual(recoverStamina(99.8), 100)
    assert.strictEqual(staminaTier(80), "surge")
    assert.strictEqual(staminaTier(45), "strong")
    assert.strictEqual(staminaTier(12), "low")
  })

  it("caps deltaMs at 50ms to prevent teleporting on backgrounded tabs", () => {
    const runners = createRunnersFromHorses(createSeedField(8).slice(0, 1))
    const afterBigDelta = stepRaceFrame(runners, 5000, 5000, () => 0.5)
    const afterCapDelta = stepRaceFrame(runners, 50, 50, () => 0.5)
    assert.strictEqual(afterBigDelta[0]!.percentLeft, afterCapDelta[0]!.percentLeft)
    assert.isBelow(afterBigDelta[0]!.percentLeft, 1)
  })

  it("applies whip boosts and decays whip over time", () => {
    const base = createRunnersFromHorses(createSeedField(8).slice(0, 2))
    const boosted = applyWhipToRunners(base, "horse-1", 80, 1000)
    assert.strictEqual(boosted[0]!.whip, 80)
    assert.strictEqual(boosted[0]!.whipCount, 1)
    const stepped = stepRaceFrame(boosted, 30, 1030, () => 0.5)
    assert.isAbove(stepped[0]!.percentLeft, stepped[1]!.percentLeft)
    assert.isBelow(stepped[0]!.whip, 80)
  })

  it("triggers CPU jockey AI bursts when randomFn rolls under burstChance", () => {
    const cpuHorse = { ...createSeedField(8)[0]!, player: makeCpuPlayer() }
    const runners = createRunnersFromHorses([cpuHorse])
    const stepped = stepRaceFrame(runners, 30, 500, () => 0.01)
    assert.strictEqual(stepped[0]!.whipCount, 1)
    assert.isAbove(stepped[0]!.whip, 0)
  })

  it("breaks simultaneous finish ties deterministically by overshoot with unique 1..N places", () => {
    const base = createRunnersFromHorses(createSeedField(8).slice(0, 3)).map((r, i) => ({
      ...r,
      percentLeft: i === 0 ? 99.9 : i === 1 ? 99.98 : 99.94
    }))
    const finished = stepRaceFrame(base, 30, 12345, () => 0.5)
    assert.isTrue(isRaceComplete(finished))
    assert.strictEqual(finished[1]!.finishPlace, 1)
    assert.strictEqual(finished[2]!.finishPlace, 2)
    assert.strictEqual(finished[0]!.finishPlace, 3)
    assert.strictEqual(finished[1]!.finishTimeMs, 12345)
  })

  it("isRaceComplete returns false for empty runner list and sortRunnersByPosition is pure", () => {
    assert.isFalse(isRaceComplete([]))
    const runners = createRunnersFromHorses(createSeedField(8).slice(0, 3)).map((r, i) => ({
      ...r,
      percentLeft: i === 0 ? 20 : i === 1 ? 80 : 50
    }))
    const sorted = sortRunnersByPosition(runners)
    assert.strictEqual(runners[0]!.id, "horse-1")
    assert.strictEqual(sorted[0]!.id, "horse-2")
    assert.strictEqual(sorted[1]!.id, "horse-3")
    assert.strictEqual(sorted[2]!.id, "horse-1")
  })

  it("formats finish split margins cleanly", () => {
    assert.strictEqual(formatSplitMargin(12000, 12000), "Winner")
    assert.strictEqual(formatSplitMargin(12450, 12000), "+0.45s")
    assert.strictEqual(formatSplitMargin(null, 12000), "")
    assert.strictEqual(formatSplitMargin(12000, null), "")
  })
})
