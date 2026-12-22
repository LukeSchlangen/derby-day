import {
  areAllHorsesSelected,
  countClaimedHorses,
  createSeedField,
  decodeHorsesSnapshot,
  findUserHorseId,
  getSilkTheme,
  horseGifSrc,
  horseProfileSrc,
  sortByNumber
} from "#domain/Horse"
import type { AppUser } from "#domain/Player"
import { assert, describe, it } from "@effect/vitest"

const alice: AppUser = {
  uid: "uid-alice",
  name: "Alice Turf",
  email: "Alice@Example.com",
  photoUrl: null,
  emailVerified: true,
  mode: "demo"
}

describe("Horse domain", () => {
  it("handles null, undefined, and non-object snapshots safely", () => {
    assert.deepStrictEqual(decodeHorsesSnapshot(null), [])
    assert.deepStrictEqual(decodeHorsesSnapshot(undefined), [])
    assert.deepStrictEqual(decodeHorsesSnapshot("bad"), [])
    assert.deepStrictEqual(decodeHorsesSnapshot(42), [])
  })

  it("decodes legacy Firebase horses, CPU players, clamps numbers, and skips invalid entries", () => {
    const raw = {
      broken: null,
      h2: { name: "Copper Sovereign", number: 2, player: { name: "computer" } },
      h12: { name: "Wild Card", number: 99, player: { name: "Alice", email: "alice@example.com" } },
      h1: { name: "Midnight Monarch", number: 1, player: null }
    }
    const decoded = decodeHorsesSnapshot(raw)
    assert.strictEqual(decoded.length, 3)
    assert.strictEqual(decoded[0]!.id, "h1")
    assert.strictEqual(decoded[1]!.id, "h2")
    assert.isTrue(decoded[1]!.player?.isComputer === true)
    assert.strictEqual(decoded[1]!.player?.name, "CPU Jockey")
    assert.strictEqual(decoded[2]!.number, 10)
  })

  it("sortByNumber does not mutate the input array", () => {
    const horses = [
      { id: "b", name: "B", number: 3, player: null },
      { id: "a", name: "A", number: 1, player: null }
    ]
    const sorted = sortByNumber(horses)
    assert.strictEqual(horses[0]!.id, "b")
    assert.strictEqual(sorted[0]!.id, "a")
  })

  it("areAllHorsesSelected returns false for an empty array", () => {
    assert.isFalse(areAllHorsesSelected([]))
    const field = createSeedField(8)
    assert.isFalse(areAllHorsesSelected(field))
    assert.strictEqual(countClaimedHorses(field), 0)
    const full = field.map((h) => ({
      ...h,
      player: { name: "CPU Jockey", email: null, photoUrl: null, uid: null, isComputer: true }
    }))
    assert.isTrue(areAllHorsesSelected(full))
    assert.strictEqual(countClaimedHorses(full), 8)
  })

  it("findUserHorseId matches by uid first, then case-insensitive email, ignoring CPU", () => {
    const horses = [
      { id: "cpu", name: "CPU", number: 1, player: { name: "CPU Jockey", email: null, photoUrl: null, uid: null, isComputer: true } },
      { id: "emailMatch", name: "Mail Horse", number: 2, player: { name: "Alice", email: "alice@example.com", photoUrl: null, uid: null, isComputer: false } }
    ]
    assert.strictEqual(findUserHorseId(horses, alice), "emailMatch")
    assert.strictEqual(findUserHorseId(horses, null), null)

    const withUid = [
      ...horses,
      { id: "uidMatch", name: "UID Horse", number: 3, player: { name: "Alice", email: "other@example.com", photoUrl: null, uid: "uid-alice", isComputer: false } }
    ]
    assert.strictEqual(findUserHorseId(withUid, alice), "emailMatch")
    assert.strictEqual(findUserHorseId([withUid[2]!], alice), "uidMatch")
  })

  it("returns root-relative clamped asset paths and valid silk themes", () => {
    assert.strictEqual(horseProfileSrc(0), "/assets/horse_profile/horse-1.png")
    assert.strictEqual(horseProfileSrc(99), "/assets/horse_profile/horse-10.png")
    assert.strictEqual(horseGifSrc(3, false), "/assets/horse_gifs/horse-3.gif")
    assert.strictEqual(horseGifSrc(3, true), "/assets/horse_gifs/horse-3-fast.gif")
    assert.strictEqual(getSilkTheme(1).label, "Crimson")
    assert.strictEqual(getSilkTheme(10).label, "Chestnut")
  })
})
