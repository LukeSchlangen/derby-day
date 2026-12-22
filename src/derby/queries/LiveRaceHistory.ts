import { SessionMode } from "#domain/Player"
import { RaceRecord } from "#domain/RaceHistory"
import { Effect, Schedule, Schema, Stream } from "effect"
import { Query } from "effect/ui"
import { DerbyService } from "../services/DerbyService.ts"

const reconnect = <A>(stream: Stream.Stream<A, { readonly message: string }>): Stream.Stream<A, string> =>
  stream.pipe(
    Stream.tapError(() => Query.reconnecting),
    Stream.retry(
      Schedule.min([Schedule.exponential("1 second"), Schedule.spaced("15 seconds")])
    ),
    Stream.mapError((err) => err.message)
  )

export class LiveRaceHistory extends Query.StreamService<LiveRaceHistory>()(
  "derby/LiveRaceHistory",
  {
    args: { mode: SessionMode },
    success: Schema.Array(RaceRecord),
    error: Schema.String
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      return ({ mode }) => reconnect(derby.raceHistoryStream(mode))
    })
  )
}
