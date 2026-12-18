import { PencilIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog"

/**
 * One editable part of an account: an "Edit" button that opens a dialog. The page itself stays
 * read-only; each section edits only its own fields, in its own dialog.
 *
 * `children` is the form, as a function so it can close the dialog when it saves. The form
 * supplies its own Cancel and Save buttons. While a section's form is not built, leave
 * `children` out and the dialog shows a placeholder with a Close button instead.
 */
export function EditDialog({
  label,
  title,
  description,
  children,
}: {
  /** Accessible name for the trigger, e.g. "Edit profile". */
  label: string
  title: string
  description: string
  children?: (api: { close: () => void }) => React.ReactNode
}) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={label}>
          <PencilIcon />
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children ? (
          children({ close: () => setOpen(false) })
        ) : (
          <>
            <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              This form is not built yet.
            </p>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Close</Button>
              </DialogClose>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
