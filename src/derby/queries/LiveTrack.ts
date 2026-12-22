import { SessionMode } from "#domain/Player"
import { TrackId } from "#domain/Track"
import { Effect, Schema, Stream } from "effect"
import { Query } from "effect/ui"
import { DerbyService } from "../services/DerbyService.ts"

export class LiveTrack extends Query.StreamService<LiveTrack>()(
  "derby/LiveTrack",
  {
    args: { mode: SessionMode },
    success: TrackId,
    error: Schema.String
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      return ({ mode }) => derby.trackStream(mode).pipe(Stream.mapError((err) => err.message))
    })
  )
}
