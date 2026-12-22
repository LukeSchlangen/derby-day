import {
  computeHorseLeaderboard,
  computeJockeyLeaderboard,
  decodeRaceHistorySnapshot
} from "#domain/RaceHistory"
import { assert, describe, it } from "@effect/vitest"

describe("RaceHistory domain", () => {
  it("handles empty and legacy horses[] array snapshots gracefully", () => {
    assert.deepStrictEqual(decodeRaceHistorySnapshot(null), [])
    const raw = {
      legacy1: [
        { id: "h2", name: "Copper Sovereign", number: 2, finishPlace: 2, player: { name: "computer" } },
        { id: "h1", name: "Midnight Monarch", number: 1, finishPlace: 1, player: { name: "Luke" } }
      ],
      modern1: {
        completedAt: 2000,
        trackId: "dirt-night",
        durationMs: 15400,
        standings: [
          {
            horseId: "h1",
            horseName: "Midnight Monarch",
            horseNumber: 1,
            playerName: "Luke",
            playerPhotoUrl: null,
            isComputer: false,
            finishPlace: 1,
            finishTimeMs: 14100,
            whipCount: 12
          },
          {
            horseId: "h3",
            horseName: "Clover Gambit",
            horseNumber: 3,
            playerName: "Sam",
            playerPhotoUrl: null,
            isComputer: false,
            finishPlace: 2,
            finishTimeMs: 15400,
            whipCount: 9
          }
        ]
      }
    }

    const records = decodeRaceHistorySnapshot(raw)
    assert.strictEqual(records.length, 2)
    assert.strictEqual(records[0]!.id, "modern1")
    assert.strictEqual(records[0]!.trackId, "dirt-night")
    assert.strictEqual(records[1]!.id, "legacy1")
    assert.strictEqual(records[1]!.standings[0]!.horseName, "Midnight Monarch")
    assert.strictEqual(records[1]!.standings[1]!.playerName, "CPU Jockey")
  })

  it("aggregates horse and jockey leaderboards deterministically", () => {
    const records = decodeRaceHistorySnapshot({
      r1: {
        completedAt: 1000,
        trackId: "turf-day",
        durationMs: 16000,
        standings: [
          { horseId: "h1", horseName: "Midnight Monarch", horseNumber: 1, playerName: "Luke", playerPhotoUrl: null, isComputer: false, finishPlace: 1, finishTimeMs: 15000, whipCount: 10 },
          { horseId: "h2", horseName: "Copper Sovereign", horseNumber: 2, playerName: "CPU Jockey", playerPhotoUrl: null, isComputer: true, finishPlace: 2, finishTimeMs: 16000, whipCount: 8 }
        ]
      },
      r2: {
        completedAt: 2000,
        trackId: "dirt-day",
        durationMs: 15500,
        standings: [
          { horseId: "h1", horseName: "Midnight Monarch", horseNumber: 1, playerName: "Luke", playerPhotoUrl: null, isComputer: false, finishPlace: 1, finishTimeMs: 14500, whipCount: 11 },
          { horseId: "h2", horseName: "Copper Sovereign", horseNumber: 2, playerName: "Sam", playerPhotoUrl: null, isComputer: false, finishPlace: 2, finishTimeMs: 15500, whipCount: 9 }
        ]
      }
    })

    const horses = computeHorseLeaderboard(records)
    assert.strictEqual(horses[0]!.name, "Midnight Monarch")
    assert.strictEqual(horses[0]!.wins, 2)
    assert.strictEqual(horses[0]!.winRate, 100)
    assert.strictEqual(horses[0]!.bestTimeMs, 14500)

    const jockeys = computeJockeyLeaderboard(records)
    assert.strictEqual(jockeys[0]!.name, "Luke")
    assert.strictEqual(jockeys[0]!.wins, 2)
    assert.strictEqual(jockeys[1]!.podiums, 1)
  })
})
