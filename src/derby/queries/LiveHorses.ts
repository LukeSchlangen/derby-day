import { Horse } from "#domain/Horse"
import { SessionMode } from "#domain/Player"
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

export class LiveHorses extends Query.StreamService<LiveHorses>()(
  "derby/LiveHorses",
  {
    args: { mode: SessionMode },
    success: Schema.Array(Horse),
    error: Schema.String
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const derby = yield* DerbyService
      return ({ mode }) => reconnect(derby.horsesStream(mode))
    })
  )
}
