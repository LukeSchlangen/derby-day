import { getSilkTheme, type Horse, horseProfileSrc, ROBOT_AVATAR_SRC } from "#domain/Horse"
import { type AppUser, getUserInitials, isComputerPlayer, isSamePlayer } from "#domain/Player"
import type { Html } from "effect/ui/html"
import { Avatar, Button } from "effect/ui/kit"

export const HorseCard = <M>(
  h: Html.H<M>,
  options: {
    readonly horse: Horse
    readonly user: AppUser
    readonly disabled?: boolean
    readonly onSelect: (horse: Horse) => M
  }
) => {
  const { horse, user } = options
  const silk = getSilkTheme(horse.number)
  const isMine = isSamePlayer(horse.player, user)
  const isCpu = isComputerPlayer(horse.player)
  const isTakenByOther = horse.player !== null && !isMine && !isCpu

  const statusTag = isMine
    ? h.span.class("status-tag status-tag-mine").children("Your Mount")
    : isCpu
    ? h.span.class("status-tag status-tag-cpu").children("CPU")
    : isTakenByOther
    ? h.span.class("status-tag status-tag-taken").children("Taken")
    : h.span.class("status-tag status-tag-open").children("Open")

  const subtitle = isMine
    ? "Tap to release gate"
    : horse.player
    ? horse.player.name
    : `Gate #${horse.number} · ${silk.label}`

  return Button(h, {
    props: {
      disabled: options.disabled === true || isTakenByOther || isCpu,
      focusableWhenDisabled: true
    },
    onPress: options.onSelect(horse)
  })
    .class(
      "horse-card",
      isMine ? "horse-card-mine" : undefined,
      isTakenByOther || isCpu ? "horse-card-taken" : undefined
    )
    .attr(
      "aria-label",
      `${horse.name}, gate ${horse.number}, ${
        isMine ? "your mount, click to release" : horse.player ? `claimed by ${horse.player.name}` : "open gate, click to claim"
      }`
    )
    .attr("aria-pressed", isMine ? "true" : "false")
    .children(
      h.span
        .class("horse-card-stripe")
        .style({ backgroundColor: silk.cloth }),
      h.span
        .class("silk-badge")
        .style({ backgroundColor: silk.cloth, color: silk.text, borderColor: silk.accent })
        .children(String(horse.number)),
      h.img
        .class("horse-portrait")
        .attr("src", horseProfileSrc(horse.number))
        .attr("alt", "")
        .attr("loading", "lazy"),
      h.span.class("horse-card-info").children(
        h.span.class("horse-card-name").children(horse.name),
        h.span.class("horse-card-meta").children(statusTag, h.span(subtitle))
      ),
      horse.player !== null
        ? Avatar(h, {
          key: `avatar-${horse.id}`,
          props: {
            src: isCpu ? ROBOT_AVATAR_SRC : (horse.player.photoUrl ?? "")
          },
          view: (avatar) =>
            avatar.root(h.span.class("avatar avatar-sm")).children(
              avatar.image(h.img.class("avatar-img").attr("alt", horse.player?.name ?? "")),
              avatar.fallback(h.span.class("avatar-fallback"))?.children(
                isCpu ? "AI" : getUserInitials(horse.player?.name ?? "J")
              )
            )
        })
        : null
    )
}
