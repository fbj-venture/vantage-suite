import {
  CalendarDaysIcon,
  HandHeartIcon,
  HeartHandshakeIcon,
  UserRoundCogIcon,
  UsersIcon,
  UsersRoundIcon,
  type LucideIcon,
} from "lucide-react"

import type { SectionApp } from "#/permissions/app-access"

type Brand = { name: string; icon: LucideIcon; colour: string }

// Name, icon and brand colour of each app. The colour classes are written out in full so Tailwind
// can see them.
export const APP_BRANDS: Record<SectionApp | "admin", Brand> = {
  admin: { name: "Admin", icon: UserRoundCogIcon, colour: "text-app-admin" },
  people: { name: "People", icon: UsersIcon, colour: "text-app-people" },
  serving: { name: "Serving", icon: HandHeartIcon, colour: "text-app-serving" },
  groups: { name: "Groups", icon: UsersRoundIcon, colour: "text-app-groups" },
  shepherding: { name: "Shepherding", icon: HeartHandshakeIcon, colour: "text-app-shepherding" },
  calendar: { name: "Calendar", icon: CalendarDaysIcon, colour: "text-app-calendar" },
}
