import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { KeyRoundIcon, LogOutIcon, UserIcon } from "lucide-react"
import { useState } from "react"

import { Avatar, AvatarFallback } from "#/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu"
import { sendMyPasswordLink } from "#/server/password-reset"
import { signOut } from "#/server/session"

/** Avatar button that opens a menu with the signed-in user's details and a log out action. */
export function UserMenu({ user }: { user: { name?: string | null; email: string } }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [linkStatus, setLinkStatus] = useState<
    | { state: "idle" }
    | { state: "sending" }
    | { state: "sent" }
    | { state: "failed"; error: string }
  >({ state: "idle" })

  async function emailPasswordLink() {
    setLinkStatus({ state: "sending" })
    try {
      const result = await sendMyPasswordLink()
      setLinkStatus(result.ok ? { state: "sent" } : { state: "failed", error: result.error })
    } catch {
      setLinkStatus({ state: "failed", error: "The email could not be sent." })
    }
  }

  async function handleSignOut() {
    try {
      await signOut()
    } finally {
      // Nothing cached for this user (permissions, preferences, admin data) should outlive the session.
      queryClient.clear()
      // Reload route data so guards see the cleared session, then leave.
      await router.invalidate()
      await router.navigate({ to: "/" })
    }
  }

  return (
    // Forget the last result when the menu closes, so it starts fresh next time.
    <DropdownMenu onOpenChange={(open) => !open && setLinkStatus({ state: "idle" })}>
      <DropdownMenuTrigger
        className="rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        aria-label="Account menu"
      >
        <Avatar>
          <AvatarFallback>
            <UserIcon className="size-4" />
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          {user.name && <p className="truncate text-sm font-medium">{user.name}</p>}
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {/* Stays open on select, so the result can be shown in place of the label. */}
        <DropdownMenuItem
          disabled={linkStatus.state === "sending" || linkStatus.state === "sent"}
          onSelect={(event) => {
            event.preventDefault()
            void emailPasswordLink()
          }}
        >
          <KeyRoundIcon />
          {linkStatus.state === "sending"
            ? "Sending…"
            : linkStatus.state === "sent"
              ? `Link sent to ${user.email}`
              : "Email me a password reset link"}
        </DropdownMenuItem>
        {linkStatus.state === "failed" && (
          <p role="alert" className="px-2 pb-1.5 text-xs text-destructive">
            {linkStatus.error}
          </p>
        )}
        <DropdownMenuItem onSelect={() => void handleSignOut()}>
          <LogOutIcon />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
