import { Schema } from "effect"
import { type AppUser, decodeLegacyPlayer, isSamePlayer, Player } from "./Player.ts"

export const Horse = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  number: Schema.Number,
  player: Schema.NullOr(Player)
})
export type Horse = typeof Horse.Type

export interface SilkTheme {
  readonly cloth: string
  readonly text: string
  readonly accent: string
  readonly label: string
}

const SILK_THEMES: ReadonlyArray<SilkTheme> = [
  { cloth: "#b3261e", text: "#fff9f0", accent: "#f2c14e", label: "Crimson" },
  { cloth: "#faf6ee", text: "#1d1712", accent: "#2f6b55", label: "Ivory" },
  { cloth: "#1d4f91", text: "#fff9f0", accent: "#e8b94d", label: "Royal" },
  { cloth: "#e2a72e", text: "#1d1712", accent: "#4a2e16", label: "Saffron" },
  { cloth: "#17523f", text: "#fff9f0", accent: "#e2c483", label: "Emerald" },
  { cloth: "#1e1a18", text: "#f2c14e", accent: "#d4a24c", label: "Obsidian" },
  { cloth: "#d2691e", text: "#fff9f0", accent: "#261c14", label: "Copper" },
  { cloth: "#8f3b58", text: "#fff9f0", accent: "#f1d4dc", label: "Claret" },
  { cloth: "#266c75", text: "#fff9f0", accent: "#d9ecf0", label: "Teal" },
  { cloth: "#5a3d28", text: "#fff9f0", accent: "#e0b35c", label: "Chestnut" }
]

export const clampHorseNumber = (horseNumber: number): number => {
  const rounded = Math.round(Number.isFinite(horseNumber) ? horseNumber : 1)
  return Math.max(1, Math.min(10, rounded))
}

export const getSilkTheme = (horseNumber: number): SilkTheme => {
  const index = clampHorseNumber(horseNumber) - 1
  return SILK_THEMES[index] ?? SILK_THEMES[0]!
}

export const horseProfileSrc = (horseNumber: number): string =>
  `/assets/horse_profile/horse-${clampHorseNumber(horseNumber)}.png`

export const horseGifSrc = (horseNumber: number, isFast: boolean): string => {
  const num = clampHorseNumber(horseNumber)
  return isFast ? `/assets/horse_gifs/horse-${num}-fast.gif` : `/assets/horse_gifs/horse-${num}.gif`
}

export const ROBOT_AVATAR_SRC = "/assets/robots/robot-1.png"

export const DEFAULT_DERBY_HORSES: ReadonlyArray<Horse> = [
  { id: "horse-1", name: "Midnight Monarch", number: 1, player: null },
  { id: "horse-2", name: "Copper Sovereign", number: 2, player: null },
  { id: "horse-3", name: "Clover Gambit", number: 3, player: null },
  { id: "horse-4", name: "Velvet Thunder", number: 4, player: null },
  { id: "horse-5", name: "Briar Rose", number: 5, player: null },
  { id: "horse-6", name: "Gilded Comet", number: 6, player: null },
  { id: "horse-7", name: "Iron Brigadier", number: 7, player: null },
  { id: "horse-8", name: "Meadow Lark", number: 8, player: null },
  { id: "horse-9", name: "Crimson Spur", number: 9, player: null },
  { id: "horse-10", name: "Starlight Express", number: 10, player: null }
]

export const createSeedField = (count: 8 | 10): ReadonlyArray<Horse> =>
  DEFAULT_DERBY_HORSES.slice(0, count).map((horse) => ({ ...horse, player: null }))

export const sortByNumber = (horses: ReadonlyArray<Horse>): ReadonlyArray<Horse> =>
  [...horses].sort((a, b) => a.number - b.number || a.name.localeCompare(b.name))

export const decodeHorsesSnapshot = (raw: unknown): ReadonlyArray<Horse> => {
  if (raw === null || raw === undefined || typeof raw !== "object") {
    return []
  }
  const entries = Object.entries(raw as Record<string, unknown>)
  const decoded: Array<Horse> = []

  for (const [id, value] of entries) {
    if (value === null || value === undefined || typeof value !== "object") {
      continue
    }
    const obj = value as Record<string, unknown>
    const rawNumber = typeof obj.number === "number" && Number.isFinite(obj.number)
      ? obj.number
      : decoded.length + 1
    const rawName = typeof obj.name === "string" && obj.name.trim().length > 0
      ? obj.name.trim()
      : `Gate ${clampHorseNumber(rawNumber)}`
    decoded.push({
      id,
      name: rawName,
      number: clampHorseNumber(rawNumber),
      player: decodeLegacyPlayer(obj.player)
    })
  }

  return sortByNumber(decoded)
}

export const countClaimedHorses = (horses: ReadonlyArray<Horse>): number =>
  horses.reduce((count, horse) => count + (horse.player !== null ? 1 : 0), 0)

export const areAllHorsesSelected = (horses: ReadonlyArray<Horse>): boolean =>
  horses.length > 0 && horses.every((horse) => horse.player !== null)

export const findUserHorseId = (
  horses: ReadonlyArray<Horse>,
  user: AppUser | null | undefined
): string | null => {
  if (!user) return null
  const match = horses.find((horse) => isSamePlayer(horse.player, user))
  return match ? match.id : null
}
