import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"

import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog"
import { FieldError } from "#/components/ui/field"
import { deleteUser } from "./delete.fn"

/**
 * "Are you sure?" step before permanently deleting a user. Controlled, so it can be opened from
 * the users table's row menu and from the user's page. `onDeleted` runs once it has worked, so
 * the page can leave a record that no longer exists.
 */
export function DeleteDialog({
  user,
  open,
  onOpenChange,
  onDeleted,
}: {
  user: { id: string; name: string; email: string }
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void | Promise<void>
}) {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirm() {
    setPending(true)
    setError(null)
    try {
      const result = await deleteUser({ data: { userId: user.id } })
      if (!result.ok) {
        setError(result.error)
        return
      }
      onOpenChange(false)
      // Leave first: this user's page is still mounted, and would refetch a user that is gone.
      await onDeleted?.()
      queryClient.removeQueries({ queryKey: ["admin", "user", user.id] })
      await queryClient.invalidateQueries({ queryKey: ["admin"] })
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return
        if (!next) setError(null)
        onOpenChange(next)
      }}
    >
      <DialogContent
        // A confirmation: only its buttons, or Escape, dismiss it, not a stray click outside.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Delete {user.name}?</DialogTitle>
          <DialogDescription>
            This permanently deletes the account for {user.email}, including their sign-in and app
            permissions. It cannot be undone. To block someone from signing in but keep the account,
            make them inactive instead.
          </DialogDescription>
        </DialogHeader>

        {error && <FieldError>{error}</FieldError>}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() => void confirm()}
          >
            {pending ? "Deleting…" : "Yes, delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
