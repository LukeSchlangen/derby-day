import { ROBOT_AVATAR_SRC } from "#domain/Horse"
import { getUserInitials } from "#domain/Player"
import type { Html } from "effect/ui/html"
import { Avatar } from "effect/ui/kit"

export const JockeyAvatar = <M>(
  h: Html.H<M>,
  options: {
    readonly key: string
    readonly name: string
    readonly photoUrl: string | null
    readonly isComputer: boolean
    readonly size?: "sm" | "md" | "lg"
  }
) => {
  const sizeClass = options.size === "sm"
    ? "avatar avatar-sm"
    : options.size === "lg"
    ? "avatar avatar-lg"
    : "avatar"

  return Avatar(h, {
    key: options.key,
    props: {
      src: options.isComputer ? ROBOT_AVATAR_SRC : (options.photoUrl ?? "")
    },
    view: (avatar) =>
      avatar.root(h.span.class(sizeClass)).children(
        avatar.image(h.img.class("avatar-img").attr("alt", options.name)),
        avatar.fallback(h.span.class("avatar-fallback"))?.children(
          options.isComputer ? "AI" : getUserInitials(options.name)
        )
      )
  })
}
