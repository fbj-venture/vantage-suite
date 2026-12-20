import { Outlet } from "@tanstack/react-router"
import {
  CalendarDaysIcon,
  HandHeartIcon,
  HeartHandshakeIcon,
  UsersIcon,
  UsersRoundIcon,
  type LucideIcon,
} from "lucide-react"

import { UserMenu } from "#/components/user-menu"
import type { SectionApp } from "#/permissions/app-access"

// Name, icon and brand colour of each app. The colour classes are written out in full so Tailwind
// can see them. The glow colour (--app-glow) comes from the app's own stylesheet.
const APP_BRANDS: Record<SectionApp, { name: string; icon: LucideIcon; colour: string }> = {
  people: { name: "People", icon: UsersIcon, colour: "text-app-people" },
  serving: { name: "Serving", icon: HandHeartIcon, colour: "text-app-serving" },
  groups: { name: "Groups", icon: UsersRoundIcon, colour: "text-app-groups" },
  shepherding: { name: "Shepherding", icon: HeartHandshakeIcon, colour: "text-app-shepherding" },
  calendar: { name: "Calendar", icon: CalendarDaysIcon, colour: "text-app-calendar" },
}

/**
 * The page frame shared by the app sections: a header with the app brand, a slot for page links
 * and the account menu, then the page itself. Used by each app's layout route.
 */
export function AppLayout({
  app,
  user,
}: {
  app: SectionApp
  user: { id: string; name?: string | null; email: string }
}) {
  const { name, icon: Icon, colour } = APP_BRANDS[app]

  return (
    // The marker the app theme CSS matches on (see the -<app>.css files). display: contents keeps
    // this wrapper out of the layout.
    <div data-app={app} className="contents">
      <header>
        <nav className="grid grid-cols-[auto_1fr_auto] items-center gap-4 border-b px-6 py-3">
          {/* Left: app brand. Not a link. The name is the app colour; only the glow (--app-glow)
              changes between light and dark mode. */}
          <div
            className={`flex items-center gap-2.5 font-display text-3xl font-bold ${colour} filter-[drop-shadow(0_0_6px_color-mix(in_oklab,var(--app-glow)_60%,transparent))_drop-shadow(0_0_20px_color-mix(in_oklab,var(--app-glow)_40%,transparent))]`}
          >
            <Icon className="size-7" />
            {name}
          </div>

          {/* Centre: page links. Scrolls sideways on a narrow screen rather than wrapping. */}
          <div className="flex items-center justify-center gap-1 overflow-x-auto"></div>

          {/* Right: account menu (with the theme button) */}
          <div className="flex items-center justify-end gap-2">
            <UserMenu user={user} />
          </div>
        </nav>
      </header>
      <main className="m-auto my-7 w-full max-w-screen-2xl px-6">
        <Outlet />
      </main>
    </div>
  )
}
