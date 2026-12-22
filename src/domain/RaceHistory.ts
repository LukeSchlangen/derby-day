import { Schema } from "effect"
import { clampHorseNumber } from "./Horse.ts"
import { decodeLegacyPlayer } from "./Player.ts"
import { type RaceRunner, sortRunnersByPosition } from "./Race.ts"
import { DEFAULT_TRACK_ID, isTrackId, TrackId } from "./Track.ts"

export const RaceStanding = Schema.Struct({
  horseId: Schema.String,
  horseName: Schema.String,
  horseNumber: Schema.Number,
  playerName: Schema.String,
  playerPhotoUrl: Schema.NullOr(Schema.String),
  isComputer: Schema.Boolean,
  finishPlace: Schema.Number,
  finishTimeMs: Schema.NullOr(Schema.Number),
  whipCount: Schema.Number
})
export type RaceStanding = typeof RaceStanding.Type

export const RaceRecord = Schema.Struct({
  id: Schema.String,
  completedAt: Schema.Number,
  trackId: TrackId,
  durationMs: Schema.Number,
  standings: Schema.Array(RaceStanding)
})
export type RaceRecord = typeof RaceRecord.Type

export interface LeaderboardEntry {
  readonly name: string
  readonly key: string
  readonly races: number
  readonly wins: number
  readonly podiums: number
  readonly winRate: number
  readonly bestTimeMs: number | null
  readonly horseNumber?: number
  readonly photoUrl?: string | null
  readonly isComputer?: boolean
}

export const buildRaceRecord = (options: {
  readonly id: string
  readonly completedAt: number
  readonly trackId: TrackId
  readonly runners: ReadonlyArray<RaceRunner>
}): RaceRecord => {
  const ordered = sortRunnersByPosition(options.runners)
  const standings: Array<RaceStanding> = ordered.map((runner, index) => ({
    horseId: runner.id,
    horseName: runner.name,
    horseNumber: clampHorseNumber(runner.number),
    playerName: runner.player?.name ?? "Unclaimed",
    playerPhotoUrl: runner.player?.photoUrl ?? null,
    isComputer: runner.player?.isComputer ?? true,
    finishPlace: runner.finishPlace ?? index + 1,
    finishTimeMs: runner.finishTimeMs,
    whipCount: runner.whipCount
  }))
  const durationMs = standings.reduce(
    (max, item) => (item.finishTimeMs !== null && item.finishTimeMs > max ? item.finishTimeMs : max),
    0
  )
  return {
    id: options.id,
    completedAt: options.completedAt,
    trackId: options.trackId,
    durationMs,
    standings
  }
}

const decodeStandingsArray = (rawList: ReadonlyArray<unknown>): ReadonlyArray<RaceStanding> => {
  const items: Array<RaceStanding> = []
  rawList.forEach((rawItem, index) => {
    if (rawItem === null || rawItem === undefined || typeof rawItem !== "object") {
      return
    }
    const obj = rawItem as Record<string, unknown>
    const decodedPlayer = decodeLegacyPlayer(obj.player)
    const horseNumber = clampHorseNumber(
      typeof obj.horseNumber === "number"
        ? obj.horseNumber
        : typeof obj.number === "number"
        ? obj.number
        : index + 1
    )
    const horseName = typeof obj.horseName === "string" && obj.horseName.trim().length > 0
      ? obj.horseName.trim()
      : typeof obj.name === "string" && obj.name.trim().length > 0
      ? obj.name.trim()
      : `Gate ${horseNumber}`
    const playerName = typeof obj.playerName === "string" && obj.playerName.trim().length > 0
      ? obj.playerName.trim()
      : decodedPlayer?.name ?? "CPU Jockey"
    const finishPlace = typeof obj.finishPlace === "number" && Number.isFinite(obj.finishPlace)
      ? Math.max(1, Math.round(obj.finishPlace))
      : index + 1

    items.push({
      horseId: typeof obj.horseId === "string"
        ? obj.horseId
        : typeof obj.id === "string"
        ? obj.id
        : `horse-${horseNumber}`,
      horseName,
      horseNumber,
      playerName,
      playerPhotoUrl: typeof obj.playerPhotoUrl === "string"
        ? obj.playerPhotoUrl
        : decodedPlayer?.photoUrl ?? null,
      isComputer: typeof obj.isComputer === "boolean"
        ? obj.isComputer
        : decodedPlayer?.isComputer ?? true,
      finishPlace,
      finishTimeMs: typeof obj.finishTimeMs === "number" && Number.isFinite(obj.finishTimeMs)
        ? Math.round(obj.finishTimeMs)
        : null,
      whipCount: typeof obj.whipCount === "number" && Number.isFinite(obj.whipCount)
        ? Math.max(0, Math.round(obj.whipCount))
        : 0
    })
  })
  return [...items].sort((a, b) => a.finishPlace - b.finishPlace || a.horseNumber - b.horseNumber)
}

export const decodeRaceHistorySnapshot = (raw: unknown): ReadonlyArray<RaceRecord> => {
  if (raw === null || raw === undefined || typeof raw !== "object") {
    return []
  }

  const records: Array<RaceRecord> = []
  for (const [id, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (entry === null || entry === undefined) continue

    // Legacy format: old app pushed raw horses[] arrays directly into race_history
    if (Array.isArray(entry)) {
      const standings = decodeStandingsArray(entry)
      if (standings.length === 0) continue
      records.push({
        id,
        completedAt: 0,
        trackId: DEFAULT_TRACK_ID,
        durationMs: 0,
        standings
      })
      continue
    }

    if (typeof entry !== "object") continue
    const obj = entry as Record<string, unknown>
    if (!Array.isArray(obj.standings)) continue
    const standings = decodeStandingsArray(obj.standings)
    if (standings.length === 0) continue

    records.push({
      id,
      completedAt: typeof obj.completedAt === "number" && Number.isFinite(obj.completedAt)
        ? obj.completedAt
        : 0,
      trackId: isTrackId(obj.trackId) ? obj.trackId : DEFAULT_TRACK_ID,
      durationMs: typeof obj.durationMs === "number" && Number.isFinite(obj.durationMs)
        ? Math.max(0, Math.round(obj.durationMs))
        : 0,
      standings
    })
  }

  return records.sort((a, b) => b.completedAt - a.completedAt || b.id.localeCompare(a.id))
}

export const computeHorseLeaderboard = (
  records: ReadonlyArray<RaceRecord>
): ReadonlyArray<LeaderboardEntry> => {
  const map = new Map<string, {
    name: string
    horseNumber: number
    races: number
    wins: number
    podiums: number
    bestTimeMs: number | null
  }>()

  for (const record of records) {
    for (const s of record.standings) {
      const key = s.horseName.toLowerCase()
      const current = map.get(key) ?? {
        name: s.horseName,
        horseNumber: s.horseNumber,
        races: 0,
        wins: 0,
        podiums: 0,
        bestTimeMs: null
      }
      const nextBest = s.finishTimeMs !== null
        ? current.bestTimeMs === null
          ? s.finishTimeMs
          : Math.min(current.bestTimeMs, s.finishTimeMs)
        : current.bestTimeMs

      map.set(key, {
        name: current.name,
        horseNumber: current.horseNumber,
        races: current.races + 1,
        wins: current.wins + (s.finishPlace === 1 ? 1 : 0),
        podiums: current.podiums + (s.finishPlace <= 3 ? 1 : 0),
        bestTimeMs: nextBest
      })
    }
  }

  return Array.from(map.entries())
    .map(([key, row]) => ({
      key,
      name: row.name,
      horseNumber: row.horseNumber,
      races: row.races,
      wins: row.wins,
      podiums: row.podiums,
      winRate: row.races > 0 ? Math.round((row.wins / row.races) * 100) : 0,
      bestTimeMs: row.bestTimeMs
    }))
    .sort((a, b) => b.wins - a.wins || b.podiums - a.podiums || b.winRate - a.winRate || a.name.localeCompare(b.name))
}

export const computeJockeyLeaderboard = (
  records: ReadonlyArray<RaceRecord>
): ReadonlyArray<LeaderboardEntry> => {
  const map = new Map<string, {
    name: string
    races: number
    wins: number
    podiums: number
    bestTimeMs: number | null
    photoUrl: string | null
    isComputer: boolean
  }>()

  for (const record of records) {
    for (const s of record.standings) {
      const key = s.isComputer ? "cpu-jockey" : s.playerName.trim().toLowerCase()
      const current = map.get(key) ?? {
        name: s.isComputer ? "CPU Jockey" : s.playerName,
        races: 0,
        wins: 0,
        podiums: 0,
        bestTimeMs: null,
        photoUrl: s.playerPhotoUrl,
        isComputer: s.isComputer
      }
      const nextBest = s.finishTimeMs !== null
        ? current.bestTimeMs === null
          ? s.finishTimeMs
          : Math.min(current.bestTimeMs, s.finishTimeMs)
        : current.bestTimeMs

      map.set(key, {
        name: current.name,
        races: current.races + 1,
        wins: current.wins + (s.finishPlace === 1 ? 1 : 0),
        podiums: current.podiums + (s.finishPlace <= 3 ? 1 : 0),
        bestTimeMs: nextBest,
        photoUrl: current.photoUrl ?? s.playerPhotoUrl,
        isComputer: current.isComputer
      })
    }
  }

  return Array.from(map.entries())
    .map(([key, row]) => ({
      key,
      name: row.name,
      races: row.races,
      wins: row.wins,
      podiums: row.podiums,
      winRate: row.races > 0 ? Math.round((row.wins / row.races) * 100) : 0,
      bestTimeMs: row.bestTimeMs,
      photoUrl: row.photoUrl,
      isComputer: row.isComputer
    }))
    .sort((a, b) => b.wins - a.wins || b.podiums - a.podiums || b.winRate - a.winRate || a.name.localeCompare(b.name))
}

export const formatRelativeDate = (timestamp: number): string => {
  if (!timestamp || timestamp <= 0) return "Classic Archive"
  const date = new Date(timestamp)
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  })
}
