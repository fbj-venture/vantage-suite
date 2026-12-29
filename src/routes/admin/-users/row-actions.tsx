import { getRouteApi, Link } from "@tanstack/react-router"
import {
  ContactIcon,
  MailIcon,
  MoreHorizontalIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  UserXIcon,
  VenetianMaskIcon,
} from "lucide-react"
import { useState } from "react"

import { Button } from "#/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu"
import { useCanEditPeople } from "#/permissions/use-people-ability"
import { ActiveDialog } from "./active-dialog"
import { PermissionsDialog } from "./permissions-dialog"
import { ImpersonateDialog } from "./impersonate-dialog"
import { sendPasswordLink } from "./send-password-link.fn"
import type { AdminUser } from "./users.fn"
import { isInactive } from "./user-status"

const layout = getRouteApi("/admin")

/** The "..." menu at the end of a table row: email a password link, impersonate, edit permissions, set active status, and (linked accounts) open the person in People. */
export function RowActions({ user }: { user: AdminUser }) {
  const canEditPeople = useCanEditPeople(layout.useLoaderData().id)
  const [confirming, setConfirming] = useState(false)
  const [activeOpen, setActiveOpen] = useState(false)
  const [permissionsOpen, setPermissionsOpen] = useState(false)
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null)

  async function emailLink() {
    setNotice({ text: "Sending…", failed: false })
    try {
      const result = await sendPasswordLink({ data: { userId: user.id } })
      setNotice(
        result.ok
          ? { text: `Link sent to ${result.email}`, failed: false }
          : { text: result.error, failed: true },
      )
    } catch {
      setNotice({ text: "The email could not be sent.", failed: true })
    }
    // Leave failures up until the next try; clear the success message after a few seconds.
    setTimeout(() => setNotice((current) => (current?.failed ? current : null)), 5000)
  }

  // Better Auth does not allow impersonating admins, so don't offer it.
  const isAdmin = user.role === "admin"
  const inactive = isInactive(user)

  return (
    <div className="flex items-center justify-end gap-2">
      {notice && (
        <span
          role="status"
          className={`max-w-48 text-xs ${notice.failed ? "text-destructive" : "text-muted-foreground"}`}
        >
          {notice.text}
        </span>
      )}
      {/* Not modal, so the page is not left unclickable when the dialog opens from this menu. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${user.name}`}>
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {user.personId && canEditPeople && (
            <DropdownMenuItem asChild>
              <Link
                to="/people/$personId"
                params={{ personId: user.personId }}
                search={{ from: "admin" }}
              >
                <ContactIcon />
                View in People
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => void emailLink()}>
            <MailIcon />
            Email a password link
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={isAdmin}
            title={isAdmin ? "Admins cannot be impersonated" : undefined}
            onSelect={() => setConfirming(true)}
          >
            <VenetianMaskIcon />
            Impersonate
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setPermissionsOpen(true)}>
            <ShieldCheckIcon />
            Edit permissions…
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setActiveOpen(true)}>
            {inactive ? <UserCheckIcon /> : <UserXIcon />}
            {inactive ? "Reactivate…" : "Make inactive…"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Lives beside the menu, not inside it, because the menu unmounts its items when it closes. */}
      <ImpersonateDialog user={user} open={confirming} onOpenChange={setConfirming} />
      <PermissionsDialog user={user} open={permissionsOpen} onOpenChange={setPermissionsOpen} />
      <ActiveDialog user={user} open={activeOpen} onOpenChange={setActiveOpen} />
    </div>
  )
}
