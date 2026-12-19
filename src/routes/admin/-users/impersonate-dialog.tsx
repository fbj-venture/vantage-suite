import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { useState } from "react"

import { Badge } from "#/components/ui/badge"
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
import { appBadgeClass } from "./app-colours"
import { startImpersonation } from "./start-impersonation"
import { isInactive } from "./user-status"
import type { AdminUser } from "./users.fn"

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] items-baseline gap-3 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
}

/** "Are you sure?" step before impersonating: shows who it is, then does it on confirm. */
export function ImpersonateDialog({
  user,
  open,
  onOpenChange,
}: {
  user: AdminUser
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const inactive = isInactive(user)

  async function confirm() {
    setPending(true)
    setError(null)
    try {
      const result = await startImpersonation({ userId: user.id, queryClient, router })
      if (!result.ok) {
        setError(result.error)
        return
      }
      onOpenChange(false)
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent
        // A confirmation: only its buttons, or Escape, dismiss it, not a stray click outside.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Impersonate {user.name}?</DialogTitle>
          <DialogDescription>
            You will be signed in as this person and see the suite exactly as they do. Your own
            session is replaced for up to an hour; use "Stop impersonating" in the banner at the top
            of the page to return to it.
          </DialogDescription>
        </DialogHeader>

        <dl className="divide-y rounded-md border px-3">
          <Detail label="Name">{user.name}</Detail>
          <Detail label="Email">{user.email}</Detail>
          <Detail label="Role">
            <Badge variant="secondary">{user.role ?? "user"}</Badge>
          </Detail>
          <Detail label="Applications">
            {user.apps.length === 0 ? (
              <span className="text-muted-foreground">None</span>
            ) : (
              <span className="flex flex-wrap gap-1">
                {user.apps.map((app) => (
                  <Badge key={app} className={appBadgeClass(app)}>
                    {app}
                  </Badge>
                ))}
              </span>
            )}
          </Detail>
          <Detail label="Status">
            <Badge variant={inactive ? "destructive" : "outline"}>
              {inactive ? "Inactive" : "Active"}
            </Badge>
          </Detail>
        </dl>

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
          <Button type="button" disabled={pending} onClick={() => void confirm()}>
            {pending ? "Impersonating…" : "Yes, impersonate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
