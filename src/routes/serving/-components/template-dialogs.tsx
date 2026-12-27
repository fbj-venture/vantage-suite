import { useState, type FormEvent, type ReactNode, type RefObject } from "react"

import { Spinner } from "#/components/spinner"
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
  closeAtOnce = false,
  ...opening
}: Opening & {
  /** Closes without waiting for the save, and opens again with what was typed if it fails. */
  closeAtOnce?: boolean
  title: string
  textLabel: string
  name?: string
  text?: string
  onSave: (values: { name: string; text: string }) => Promise<unknown>
}) {
  const { open, setOpen, onCloseAutoFocus } = useOpening(opening)
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState<{ name: string; text: string }>()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const values = { name: field(form, "name"), text: field(form, "text") }
    const refused = (cause: unknown) =>
      setError(cause instanceof Error ? cause.message : "That could not be saved.")
    setError(undefined)
    setDraft(undefined)
    if (closeAtOnce) {
      setOpen(false)
      onSave(values).catch((cause: unknown) => {
        setDraft(values)
        refused(cause)
        setOpen(true)
      })
      return
    }
    setSaving(true)
    try {
      await onSave(values)
      setOpen(false)
    } catch (cause) {
      refused(cause)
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
        setDraft(undefined)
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
              defaultValue={draft?.name ?? name}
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
              defaultValue={draft?.text ?? text}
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
              {saving && <Spinner />}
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
  closeAtOnce = false,
  ...opening
}: Opening & {
  /** Closes without waiting; the caller says if it fails. */
  closeAtOnce?: boolean
  title: string
  children: ReactNode
  onDelete: () => Promise<unknown>
}) {
  const { open, setOpen, onCloseAutoFocus } = useOpening(opening)
  const [error, setError] = useState<string>()
  const [deleting, setDeleting] = useState(false)

  async function confirm() {
    if (closeAtOnce) {
      setOpen(false)
      onDelete().catch(() => {})
      return
    }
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
          <Button variant="outline" disabled={deleting} onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={deleting} onClick={confirm}>
            {deleting && <Spinner />}
            {deleting ? "Deleting…" : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
