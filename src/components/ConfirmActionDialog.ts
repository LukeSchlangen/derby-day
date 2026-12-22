import type { Html } from "effect/ui/html"
import { AlertDialog, Button, type DialogDismissReason } from "effect/ui/kit"

export const ConfirmActionDialog = <M>(
  h: Html.H<M>,
  options: {
    readonly key: string
    readonly open: boolean
    readonly triggerLabel: string
    readonly triggerClass?: string
    readonly triggerDisabled?: boolean
    readonly title: string
    readonly description: string
    readonly confirmLabel: string
    readonly cancelLabel?: string
    readonly onOpenChange: (open: boolean, reason?: DialogDismissReason) => M
    readonly onConfirm: () => M
  }
) =>
  AlertDialog(h, {
    key: options.key,
    props: { open: options.open },
    onEmit: {
      RequestedOpen: () => options.onOpenChange(true),
      RequestedClose: ({ reason }) => options.onOpenChange(false, reason),
      Settled: () => undefined
    },
    view: (dialog) =>
      h.div(
        dialog.trigger(
          Button(h, {
            props: { disabled: options.triggerDisabled === true }
          }).class(options.triggerClass ?? "btn btn-secondary btn-sm")
        ).children(options.triggerLabel),
        dialog.portal(h.div)?.children(
          dialog.backdrop(h.div.class("dialog-backdrop")),
          dialog.viewport(h.div.class("dialog-viewport")).children(
            dialog.popup(h.div.class("dialog-popup")).children(
              h.div.class("dialog-header").children(
                h.div(
                  dialog.title(h.h2.class("dialog-title")).children(options.title),
                  dialog.description(h.p.class("dialog-desc")).children(options.description)
                )
              ),
              h.div.class("dialog-actions").children(
                dialog.close(Button(h, {}).class("btn btn-secondary")).children(
                  options.cancelLabel ?? "Cancel"
                ),
                Button(h, {
                  onPress: options.onConfirm()
                })
                  .class("btn btn-danger")
                  .children(options.confirmLabel)
              )
            )
          )
        )
      )
  })
