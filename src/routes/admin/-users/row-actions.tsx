import { MoreHorizontalIcon, VenetianMaskIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "#/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu"
import { ImpersonateDialog } from "./impersonate-dialog"
import type { AdminUser } from "./users.fn"

/** The "..." menu at the end of a table row. For now its only action is Impersonate. */
export function RowActions({ user }: { user: AdminUser }) {
  const [confirming, setConfirming] = useState(false)

  // Better Auth does not allow impersonating admins, so don't offer it.
  const isAdmin = user.role === "admin"

  return (
    <>
      {/* Not modal, so the page is not left unclickable when the dialog opens from this menu. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${user.name}`}>
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            disabled={isAdmin}
            title={isAdmin ? "Admins cannot be impersonated" : undefined}
            onSelect={() => setConfirming(true)}
          >
            <VenetianMaskIcon />
            Impersonate
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Lives beside the menu, not inside it, because the menu unmounts its items when it closes. */}
      <ImpersonateDialog user={user} open={confirming} onOpenChange={setConfirming} />
    </>
  )
}
