import { useRouter } from "@tanstack/react-router"
import { LogOutIcon, UserIcon } from "lucide-react"

import { Avatar, AvatarFallback } from "#/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu"
import { signOut } from "#/server/session"

/** Avatar button that opens a menu with the signed-in user's details and a log out action. */
export function UserMenu({ user }: { user: { name?: string | null; email: string } }) {
  const router = useRouter()

  async function handleSignOut() {
    try {
      await signOut()
    } finally {
      // Reload route data so guards see the cleared session, then leave.
      await router.invalidate()
      await router.navigate({ to: "/" })
    }
  }

  return (
    <DropdownMenu>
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
        <DropdownMenuItem onSelect={() => void handleSignOut()}>
          <LogOutIcon />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
