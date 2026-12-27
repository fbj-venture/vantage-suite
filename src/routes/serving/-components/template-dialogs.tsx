import { useState, type FormEvent, type ReactNode, type RefObject } from "react"

import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog"
import { Input } from "#/components/ui/input"
import { Label } from "#/components/ui/label"
import { Textarea } from "#/components/ui/textarea"
import { TEMPLATE_NAME_MAX, TEMPLATE_TEXT_MAX } from "#/lib/template-rules"

/** A dialog opens from its own trigger, or, as from a menu, is opened and closed by its caller. */
type Opening = {
  trigger?: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** What gets focus on closing when there is no trigger. */
  returnFocus?: RefObject<HTMLElement | null>
}

function useOpening({ open, onOpenChange, returnFocus }: Opening) {
  const [own, setOwn] = useState(false)
  return {
    open: open ?? own,
    setOpen: onOpenChange ?? setOwn,
    onCloseAutoFocus: (event: Event) => {
      if (!returnFocus?.current) return
      event.preventDefault()
      returnFocus.current.focus()
    },
  }
}

/** A text field of a submitted form. */
const field = (form: FormData, key: string) => {
  const value = form.get(key)
  return typeof value === "string" ? value : ""
}

/**
 * A button that opens a form asking for a name and some optional text. `onSave` throws with a
 * message for the user when it cannot save; the message is shown and the form stays open.
 */
export function NameDialog({
  trigger,
  title,
  textLabel,
  name = "",
  text = "",
  onSave,
  ...opening
}: Opening & {
  title: string
  textLabel: string
  name?: string
  text?: string
  onSave: (values: { name: string; text: string }) => Promise<unknown>
}) {
  const { open, setOpen, onCloseAutoFocus } = useOpening(opening)
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSaving(true)
    setError(undefined)
    try {
      await onSave({ name: field(form, "name"), text: field(form, "text") })
      setOpen(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That could not be saved.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setError(undefined)
      }}
    >
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name-dialog-name">Name</Label>
            <Input
              id="name-dialog-name"
              name="name"
              defaultValue={name}
              maxLength={TEMPLATE_NAME_MAX}
              required
              pattern=".*\S.*"
              autoComplete="off"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="name-dialog-text">{textLabel} (optional)</Label>
            <Textarea
              id="name-dialog-text"
              name="text"
              defaultValue={text}
              maxLength={TEMPLATE_TEXT_MAX}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** A button that asks for confirmation before deleting. `onDelete` works as `onSave` above. */
export function DeleteDialog({
  trigger,
  title,
  children,
  onDelete,
  ...opening
}: Opening & {
  title: string
  children: ReactNode
  onDelete: () => Promise<unknown>
}) {
  const { open, setOpen, onCloseAutoFocus } = useOpening(opening)
  const [error, setError] = useState<string>()
  const [deleting, setDeleting] = useState(false)

  async function confirm() {
    setDeleting(true)
    setError(undefined)
    try {
      await onDelete()
      setOpen(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That could not be deleted.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setError(undefined)
      }}
    >
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{children}</DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={deleting} onClick={confirm}>
            {deleting ? "Deleting…" : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
