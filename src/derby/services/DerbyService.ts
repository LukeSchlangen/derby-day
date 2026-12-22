import { DerbyError } from "#domain/Errors"
import { createSeedField, decodeHorsesSnapshot, type Horse } from "#domain/Horse"
import {
  type AppUser,
  isComputerPlayer,
  isSamePlayer,
  makeCpuPlayer,
  playerFromUser,
  type SessionMode
} from "#domain/Player"
import { clampStamina, type WhipEvent } from "#domain/Race"
import { decodeRaceHistorySnapshot, type RaceRecord } from "#domain/RaceHistory"
import { DEFAULT_TRACK_ID, isTrackId, type TrackId } from "#domain/Track"
import { getFirebaseDb } from "#firebase/client"
import { Cause, Context, Effect, Layer, Queue, Stream } from "effect"
import {
  limitToLast,
  onChildAdded,
  onValue,
  push,
  query,
  ref,
  runTransaction,
  set,
  update
} from "firebase/database"

const makeDemoSeedHistory = (): ReadonlyArray<RaceRecord> => {
  const now = Date.now()
  return [
    {
      id: "demo-race-1",
      completedAt: now - 1000 * 60 * 38,
      trackId: "turf-day",
      durationMs: 18420,
      standings: [
        { horseId: "horse-1", horseName: "Midnight Monarch", horseNumber: 1, playerName: "Alex Rivera", playerPhotoUrl: null, isComputer: false, finishPlace: 1, finishTimeMs: 16210, whipCount: 14 },
        { horseId: "horse-4", horseName: "Velvet Thunder", horseNumber: 4, playerName: "CPU Jockey", playerPhotoUrl: null, isComputer: true, finishPlace: 2, finishTimeMs: 16890, whipCount: 11 },
        { horseId: "horse-6", horseName: "Gilded Comet", horseNumber: 6, playerName: "Samira Patel", playerPhotoUrl: null, isComputer: false, finishPlace: 3, finishTimeMs: 17150, whipCount: 12 },
        { horseId: "horse-3", horseName: "Clover Gambit", horseNumber: 3, playerName: "CPU Jockey", playerPhotoUrl: null, isComputer: true, finishPlace: 4, finishTimeMs: 17840, whipCount: 9 },
        { horseId: "horse-2", horseName: "Copper Sovereign", horseNumber: 2, playerName: "CPU Jockey", playerPhotoUrl: null, isComputer: true, finishPlace: 5, finishTimeMs: 18420, whipCount: 8 }
      ]
    },
    {
      id: "demo-race-2",
      completedAt: now - 1000 * 60 * 14,
      trackId: "dirt-night",
      durationMs: 17910,
      standings: [
        { horseId: "horse-6", horseName: "Gilded Comet", horseNumber: 6, playerName: "Samira Patel", playerPhotoUrl: null, isComputer: false, finishPlace: 1, finishTimeMs: 15880, whipCount: 15 },
        { horseId: "horse-1", horseName: "Midnight Monarch", horseNumber: 1, playerName: "Alex Rivera", playerPhotoUrl: null, isComputer: false, finishPlace: 2, finishTimeMs: 16120, whipCount: 13 },
        { horseId: "horse-8", horseName: "Meadow Lark", horseNumber: 8, playerName: "CPU Jockey", playerPhotoUrl: null, isComputer: true, finishPlace: 3, finishTimeMs: 16940, whipCount: 10 },
        { horseId: "horse-5", horseName: "Briar Rose", horseNumber: 5, playerName: "CPU Jockey", playerPhotoUrl: null, isComputer: true, finishPlace: 4, finishTimeMs: 17420, whipCount: 8 },
        { horseId: "horse-7", horseName: "Iron Brigadier", horseNumber: 7, playerName: "CPU Jockey", playerPhotoUrl: null, isComputer: true, finishPlace: 5, finishTimeMs: 17910, whipCount: 9 }
      ]
    }
  ]
}

interface DemoStore {
  horses: ReadonlyArray<Horse>
  history: ReadonlyArray<RaceRecord>
  trackId: TrackId
  readonly horseListeners: Set<(horses: ReadonlyArray<Horse>) => void>
  readonly historyListeners: Set<(history: ReadonlyArray<RaceRecord>) => void>
  readonly trackListeners: Set<(trackId: TrackId) => void>
  readonly whipListeners: Set<(event: WhipEvent) => void>
}

const createDemoStore = (options?: {
  readonly horses?: ReadonlyArray<Horse>
  readonly history?: ReadonlyArray<RaceRecord>
  readonly trackId?: TrackId
}): DemoStore => ({
  horses: options?.horses ?? createSeedField(8),
  history: options?.history ?? makeDemoSeedHistory(),
  trackId: options?.trackId ?? DEFAULT_TRACK_ID,
  horseListeners: new Set(),
  historyListeners: new Set(),
  trackListeners: new Set(),
  whipListeners: new Set()
})

const notifyHorses = (store: DemoStore) => {
  for (const listener of store.horseListeners) {
    listener(store.horses)
  }
}

const notifyHistory = (store: DemoStore) => {
  for (const listener of store.historyListeners) {
    listener(store.history)
  }
}

const notifyTrack = (store: DemoStore) => {
  for (const listener of store.trackListeners) {
    listener(store.trackId)
  }
}

const makeDemoOperations = (store: DemoStore) => ({
  horsesStream: Stream.callback<ReadonlyArray<Horse>, DerbyError>((queue) =>
    Effect.gen(function*() {
      const emit = (horses: ReadonlyArray<Horse>) => {
        Queue.offerUnsafe(queue, horses)
      }
      store.horseListeners.add(emit)
      emit(store.horses)
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          store.horseListeners.delete(emit)
        })
      )
    })
  ),

  whipStream: (horseIds: ReadonlyArray<string>) =>
    Stream.callback<WhipEvent, DerbyError>((queue) =>
      Effect.gen(function*() {
        const allowed = new Set(horseIds)
        const emit = (event: WhipEvent) => {
          if (allowed.size === 0 || allowed.has(event.horseId)) {
            Queue.offerUnsafe(queue, event)
          }
        }
        store.whipListeners.add(emit)
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            store.whipListeners.delete(emit)
          })
        )
      })
    ),

  raceHistoryStream: Stream.callback<ReadonlyArray<RaceRecord>, DerbyError>((queue) =>
    Effect.gen(function*() {
      const emit = (records: ReadonlyArray<RaceRecord>) => {
        Queue.offerUnsafe(queue, records)
      }
      store.historyListeners.add(emit)
      emit(store.history)
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          store.historyListeners.delete(emit)
        })
      )
    })
  ),

  trackStream: Stream.callback<TrackId, DerbyError>((queue) =>
    Effect.gen(function*() {
      const emit = (trackId: TrackId) => {
        Queue.offerUnsafe(queue, trackId)
      }
      store.trackListeners.add(emit)
      emit(store.trackId)
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          store.trackListeners.delete(emit)
        })
      )
    })
  ),

  claimHorse: (horseId: string, user: AppUser): Effect.Effect<void, DerbyError> =>
    Effect.gen(function*() {
      const target = store.horses.find((h) => h.id === horseId)
      if (!target) {
        return yield* new DerbyError({ operation: "claimHorse", message: "That starting gate no longer exists." })
      }
      if (target.player !== null && !isSamePlayer(target.player, user)) {
        return yield* new DerbyError({
          operation: "claimHorse",
          message: `${target.name} is already claimed by ${target.player.name}.`
        })
      }
      const nextPlayer = playerFromUser(user)
      store.horses = store.horses.map((horse) => {
        if (horse.id === horseId) {
          return { ...horse, player: nextPlayer }
        }
        if (isSamePlayer(horse.player, user)) {
          return { ...horse, player: null }
        }
        return horse
      })
      notifyHorses(store)
    }),

  releaseHorse: (horseId: string, user: AppUser): Effect.Effect<void, DerbyError> =>
    Effect.sync(() => {
      store.horses = store.horses.map((horse) => {
        if (horse.id === horseId && isSamePlayer(horse.player, user)) {
          return { ...horse, player: null }
        }
        return horse
      })
      notifyHorses(store)
    }),

  fillEmptyWithCpu: (_horses: ReadonlyArray<Horse>): Effect.Effect<void, DerbyError> =>
    Effect.sync(() => {
      const cpu = makeCpuPlayer()
      store.horses = store.horses.map((horse) =>
        horse.player === null ? { ...horse, player: cpu } : horse
      )
      notifyHorses(store)
    }),

  sendWhip: (horseId: string, power: number): Effect.Effect<void, DerbyError> =>
    Effect.sync(() => {
      const event: WhipEvent = {
        horseId,
        power: clampStamina(power),
        receivedAtMs: Date.now()
      }
      for (const listener of store.whipListeners) {
        listener(event)
      }
    }),

  saveRaceResult: (record: RaceRecord): Effect.Effect<void, DerbyError> =>
    Effect.sync(() => {
      const existing = store.history.some((r) => r.id === record.id)
      if (!existing) {
        store.history = [record, ...store.history].slice(0, 50)
        notifyHistory(store)
      }
    }),

  resetRace: (_horses: ReadonlyArray<Horse>): Effect.Effect<void, DerbyError> =>
    Effect.sync(() => {
      store.horses = store.horses.map((horse) => ({ ...horse, player: null }))
      notifyHorses(store)
    }),

  seedDefaultHorses: (count: 8 | 10): Effect.Effect<void, DerbyError> =>
    Effect.sync(() => {
      store.horses = createSeedField(count)
      notifyHorses(store)
    }),

  setTrack: (trackId: TrackId): Effect.Effect<void, DerbyError> =>
    Effect.sync(() => {
      store.trackId = trackId
      notifyTrack(store)
    })
})

const derbyErr = (operation: string, error: unknown): DerbyError =>
  new DerbyError({
    operation,
    message: error instanceof Error ? error.message : `Unexpected Firebase error during ${operation}.`
  })

export class DerbyService extends Context.Service<DerbyService, {
  readonly horsesStream: (mode: SessionMode) => Stream.Stream<ReadonlyArray<Horse>, DerbyError>
  readonly whipStream: (mode: SessionMode, horseIds: ReadonlyArray<string>) => Stream.Stream<WhipEvent, DerbyError>
  readonly raceHistoryStream: (mode: SessionMode) => Stream.Stream<ReadonlyArray<RaceRecord>, DerbyError>
  readonly trackStream: (mode: SessionMode) => Stream.Stream<TrackId, DerbyError>
  readonly claimHorse: (mode: SessionMode, horseId: string, user: AppUser) => Effect.Effect<void, DerbyError>
  readonly releaseHorse: (mode: SessionMode, horseId: string, user: AppUser) => Effect.Effect<void, DerbyError>
  readonly fillEmptyWithCpu: (mode: SessionMode, horses: ReadonlyArray<Horse>) => Effect.Effect<void, DerbyError>
  readonly sendWhip: (mode: SessionMode, horseId: string, power: number) => Effect.Effect<void, DerbyError>
  readonly saveRaceResult: (mode: SessionMode, record: RaceRecord) => Effect.Effect<void, DerbyError>
  readonly resetRace: (mode: SessionMode, horses: ReadonlyArray<Horse>) => Effect.Effect<void, DerbyError>
  readonly seedDefaultHorses: (mode: SessionMode, count: 8 | 10) => Effect.Effect<void, DerbyError>
  readonly setTrack: (mode: SessionMode, trackId: TrackId) => Effect.Effect<void, DerbyError>
}>()("derby/DerbyService") {
  static readonly layerLive = Layer.sync(DerbyService, () => {
    const demo = makeDemoOperations(createDemoStore())

    return DerbyService.of({
      horsesStream: (mode) =>
        mode === "demo"
          ? demo.horsesStream
          : Stream.callback<ReadonlyArray<Horse>, DerbyError>((queue) =>
            Effect.gen(function*() {
              const db = getFirebaseDb()
              const horsesRef = query(ref(db, "horses"), limitToLast(20))
              const unsubscribe = onValue(
                horsesRef,
                (snapshot) => {
                  Queue.offerUnsafe(queue, decodeHorsesSnapshot(snapshot.val()))
                },
                (err) => {
                  Queue.failCauseUnsafe(queue, Cause.fail(derbyErr("horsesStream", err)))
                }
              )
              yield* Effect.addFinalizer(() => Effect.sync(() => unsubscribe()))
            })
          ),

      whipStream: (mode, horseIds) =>
        mode === "demo"
          ? demo.whipStream(horseIds)
          : Stream.callback<WhipEvent, DerbyError>((queue) =>
            Effect.gen(function*() {
              const db = getFirebaseDb()
              const mountedAtMs = Date.now()
              const unsubscribers: Array<() => void> = []

              for (const horseId of horseIds) {
                const whipsRef = query(ref(db, `horses/${horseId}/whips`), limitToLast(5))
                let primed = false
                // Ignore historical whips present before the race stream attached
                const unsubValue = onValue(whipsRef, () => {
                  primed = true
                }, { onlyOnce: true })
                unsubscribers.push(unsubValue)

                const unsubChild = onChildAdded(
                  whipsRef,
                  (snapshot) => {
                    if (!primed && Date.now() - mountedAtMs < 350) {
                      return
                    }
                    const raw = snapshot.val()
                    const numeric = typeof raw === "number"
                      ? raw
                      : typeof raw === "object" && raw !== null && "power" in raw && typeof raw.power === "number"
                      ? raw.power
                      : null
                    if (numeric !== null) {
                      Queue.offerUnsafe(queue, {
                        horseId,
                        power: clampStamina(numeric),
                        receivedAtMs: Date.now()
                      })
                    }
                  },
                  (err) => {
                    Queue.failCauseUnsafe(queue, Cause.fail(derbyErr("whipStream", err)))
                  }
                )
                unsubscribers.push(unsubChild)
              }

              yield* Effect.addFinalizer(() =>
                Effect.sync(() => {
                  for (const unsub of unsubscribers) {
                    unsub()
                  }
                })
              )
            })
          ),

      raceHistoryStream: (mode) =>
        mode === "demo"
          ? demo.raceHistoryStream
          : Stream.callback<ReadonlyArray<RaceRecord>, DerbyError>((queue) =>
            Effect.gen(function*() {
              const db = getFirebaseDb()
              const historyRef = query(ref(db, "race_history"), limitToLast(50))
              const unsubscribe = onValue(
                historyRef,
                (snapshot) => {
                  Queue.offerUnsafe(queue, decodeRaceHistorySnapshot(snapshot.val()))
                },
                (err) => {
                  Queue.failCauseUnsafe(queue, Cause.fail(derbyErr("raceHistoryStream", err)))
                }
              )
              yield* Effect.addFinalizer(() => Effect.sync(() => unsubscribe()))
            })
          ),

      trackStream: (mode) =>
        mode === "demo"
          ? demo.trackStream
          : Stream.callback<TrackId, DerbyError>((queue) =>
            Effect.gen(function*() {
              const db = getFirebaseDb()
              const trackRef = ref(db, "settings/trackId")
              const unsubscribe = onValue(
                trackRef,
                (snapshot) => {
                  const val = snapshot.val()
                  Queue.offerUnsafe(queue, isTrackId(val) ? val : DEFAULT_TRACK_ID)
                },
                () => {
                  Queue.offerUnsafe(queue, DEFAULT_TRACK_ID)
                }
              )
              yield* Effect.addFinalizer(() => Effect.sync(() => unsubscribe()))
            })
          ),

      claimHorse: (mode, horseId, user) =>
        mode === "demo"
          ? demo.claimHorse(horseId, user)
          : Effect.tryPromise({
            try: async () => {
              const db = getFirebaseDb()
              const playerPayload = playerFromUser(user)
              const targetRef = ref(db, `horses/${horseId}/player`)

              const tx = await runTransaction(targetRef, (current) => {
                if (current === null || current === undefined) {
                  return playerPayload
                }
                const existing = current as Record<string, unknown>
                const sameUid = typeof existing.uid === "string" && existing.uid === user.uid
                const sameEmail = typeof existing.email === "string" &&
                  existing.email.toLowerCase() === user.email.toLowerCase()
                if (sameUid || sameEmail) {
                  return playerPayload
                }
                // Abort transaction when claimed by someone else
                return undefined
              })

              if (!tx.committed) {
                throw new Error("That horse was just claimed by another jockey.")
              }

              // Release any other horse currently owned by this user
              const horsesSnapshot = await new Promise<ReadonlyArray<Horse>>((resolve, reject) => {
                onValue(
                  ref(db, "horses"),
                  (snap) => resolve(decodeHorsesSnapshot(snap.val())),
                  reject,
                  { onlyOnce: true }
                )
              })

              const releases: Record<string, null> = {}
              for (const horse of horsesSnapshot) {
                if (horse.id !== horseId && isSamePlayer(horse.player, user) && !isComputerPlayer(horse.player)) {
                  releases[`${horse.id}/player`] = null
                }
              }
              if (Object.keys(releases).length > 0) {
                await update(ref(db, "horses"), releases)
              }
            },
            catch: (err) => derbyErr("claimHorse", err)
          }),

      releaseHorse: (mode, horseId, user) =>
        mode === "demo"
          ? demo.releaseHorse(horseId, user)
          : Effect.tryPromise({
            try: async () => {
              const db = getFirebaseDb()
              const targetRef = ref(db, `horses/${horseId}/player`)
              await runTransaction(targetRef, (current) => {
                if (current === null || current === undefined) return null
                const existing = current as Record<string, unknown>
                const sameUid = typeof existing.uid === "string" && existing.uid === user.uid
                const sameEmail = typeof existing.email === "string" &&
                  existing.email.toLowerCase() === user.email.toLowerCase()
                return sameUid || sameEmail ? null : undefined
              })
            },
            catch: (err) => derbyErr("releaseHorse", err)
          }),

      fillEmptyWithCpu: (mode, horses) =>
        mode === "demo"
          ? demo.fillEmptyWithCpu(horses)
          : Effect.tryPromise({
            try: async () => {
              const db = getFirebaseDb()
              const cpu = makeCpuPlayer()
              const updates: Record<string, unknown> = {}
              for (const horse of horses) {
                if (horse.player === null) {
                  updates[`${horse.id}/player`] = cpu
                }
              }
              if (Object.keys(updates).length > 0) {
                await update(ref(db, "horses"), updates)
              }
            },
            catch: (err) => derbyErr("fillEmptyWithCpu", err)
          }),

      sendWhip: (mode, horseId, power) =>
        mode === "demo"
          ? demo.sendWhip(horseId, power)
          : Effect.tryPromise({
            try: async () => {
              const db = getFirebaseDb()
              await push(ref(db, `horses/${horseId}/whips`), clampStamina(power))
            },
            catch: (err) => derbyErr("sendWhip", err)
          }),

      saveRaceResult: (mode, record) =>
        mode === "demo"
          ? demo.saveRaceResult(record)
          : Effect.tryPromise({
            try: async () => {
              const db = getFirebaseDb()
              await push(ref(db, "race_history"), {
                completedAt: record.completedAt,
                trackId: record.trackId,
                durationMs: record.durationMs,
                standings: record.standings
              })
            },
            catch: (err) => derbyErr("saveRaceResult", err)
          }),

      resetRace: (mode, horses) =>
        mode === "demo"
          ? demo.resetRace(horses)
          : Effect.tryPromise({
            try: async () => {
              const db = getFirebaseDb()
              // Single atomic multi-path update fixes the original .on('child_added') infinite wipe bug
              const updates: Record<string, null> = {}
              for (const horse of horses) {
                updates[`${horse.id}/player`] = null
                updates[`${horse.id}/whips`] = null
              }
              if (Object.keys(updates).length > 0) {
                await update(ref(db, "horses"), updates)
              }
            },
            catch: (err) => derbyErr("resetRace", err)
          }),

      seedDefaultHorses: (mode, count) =>
        mode === "demo"
          ? demo.seedDefaultHorses(count)
          : Effect.tryPromise({
            try: async () => {
              const db = getFirebaseDb()
              const field = createSeedField(count)
              const payload: Record<string, unknown> = {}
              for (const horse of field) {
                payload[horse.id] = {
                  name: horse.name,
                  number: horse.number,
                  player: null,
                  whips: null
                }
              }
              await set(ref(db, "horses"), payload)
            },
            catch: (err) => derbyErr("seedDefaultHorses", err)
          }),

      setTrack: (mode, trackId) =>
        mode === "demo"
          ? demo.setTrack(trackId)
          : Effect.tryPromise({
            try: async () => {
              const db = getFirebaseDb()
              await set(ref(db, "settings/trackId"), trackId)
            },
            catch: (err) => derbyErr("setTrack", err)
          })
    })
  })

  static readonly layerMemory = (options?: {
    readonly horses?: ReadonlyArray<Horse>
    readonly history?: ReadonlyArray<RaceRecord>
    readonly trackId?: TrackId
  }) =>
    Layer.sync(DerbyService, () => {
      const store = createDemoStore(options)
      const ops = makeDemoOperations(store)
      return DerbyService.of({
        horsesStream: () => ops.horsesStream,
        whipStream: (_mode, horseIds) => ops.whipStream(horseIds),
        raceHistoryStream: () => ops.raceHistoryStream,
        trackStream: () => ops.trackStream,
        claimHorse: (_mode, horseId, user) => ops.claimHorse(horseId, user),
        releaseHorse: (_mode, horseId, user) => ops.releaseHorse(horseId, user),
        fillEmptyWithCpu: (_mode, horses) => ops.fillEmptyWithCpu(horses),
        sendWhip: (_mode, horseId, power) => ops.sendWhip(horseId, power),
        saveRaceResult: (_mode, record) => ops.saveRaceResult(record),
        resetRace: (_mode, horses) => ops.resetRace(horses),
        seedDefaultHorses: (_mode, count) => ops.seedDefaultHorses(count),
        setTrack: (_mode, trackId) => ops.setTrack(trackId)
      })
    })
}
