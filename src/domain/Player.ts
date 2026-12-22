import { Schema } from "effect"

export const SessionMode = Schema.Literals(["firebase", "demo"])
export type SessionMode = typeof SessionMode.Type

export const Player = Schema.Struct({
  name: Schema.String,
  email: Schema.NullOr(Schema.String),
  photoUrl: Schema.NullOr(Schema.String),
  uid: Schema.NullOr(Schema.String),
  isComputer: Schema.Boolean
})
export type Player = typeof Player.Type

export const AppUser = Schema.Struct({
  uid: Schema.String,
  name: Schema.String,
  email: Schema.String,
  photoUrl: Schema.NullOr(Schema.String),
  emailVerified: Schema.Boolean,
  mode: SessionMode
})
export type AppUser = typeof AppUser.Type

export const makeCpuPlayer = (): Player => ({
  name: "CPU Jockey",
  email: null,
  photoUrl: null,
  uid: null,
  isComputer: true
})

export const isComputerPlayer = (player: Player | null | undefined): boolean => {
  if (!player) return false
  if (player.isComputer) return true
  const normalized = player.name.trim().toLowerCase()
  return normalized === "computer" || normalized === "cpu jockey" || normalized === "cpu"
}

export const isSamePlayer = (
  player: Player | null | undefined,
  user: AppUser | null | undefined
): boolean => {
  if (!player || !user || isComputerPlayer(player)) return false
  if (player.uid !== null && player.uid !== "" && player.uid === user.uid) {
    return true
  }
  if (player.email !== null && player.email !== "" && user.email !== "") {
    return player.email.trim().toLowerCase() === user.email.trim().toLowerCase()
  }
  return false
}

export const playerFromUser = (user: AppUser): Player => ({
  name: user.name.trim() || user.email || "Guest Jockey",
  email: user.email || null,
  photoUrl: user.photoUrl,
  uid: user.uid,
  isComputer: false
})

export const decodeLegacyPlayer = (raw: unknown): Player | null => {
  if (raw === null || raw === undefined || typeof raw !== "object") {
    return null
  }
  const obj = raw as Record<string, unknown>
  const rawName = typeof obj.name === "string" && obj.name.trim().length > 0
    ? obj.name.trim()
    : typeof obj.displayName === "string" && obj.displayName.trim().length > 0
    ? obj.displayName.trim()
    : null
  if (rawName === null) {
    return null
  }
  const normalized = rawName.toLowerCase()
  const isCpu = obj.isComputer === true ||
    normalized === "computer" ||
    normalized === "cpu jockey" ||
    normalized === "cpu"

  return {
    name: isCpu ? "CPU Jockey" : rawName,
    email: typeof obj.email === "string" && obj.email.trim().length > 0 ? obj.email.trim() : null,
    photoUrl: typeof obj.photoUrl === "string" && obj.photoUrl.trim().length > 0
      ? obj.photoUrl.trim()
      : typeof obj.photoURL === "string" && obj.photoURL.trim().length > 0
      ? obj.photoURL.trim()
      : null,
    uid: typeof obj.uid === "string" && obj.uid.trim().length > 0 ? obj.uid.trim() : null,
    isComputer: isCpu
  }
}

export const getUserInitials = (name: string): string => {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0)
  if (parts.length === 0) return "DJ"
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase()
}
