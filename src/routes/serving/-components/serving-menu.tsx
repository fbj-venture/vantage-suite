import { Link, type LinkProps } from "@tanstack/react-router"
import {
  BookOpenIcon,
  ChevronDownIcon,
  LayoutTemplateIcon,
  ListOrderedIcon,
  Settings2Icon,
  TableIcon,
  type LucideIcon,
} from "lucide-react"
import { NavigationMenu as NavigationMenuPrimitive } from "radix-ui"

import { Button } from "#/components/ui/button"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from "#/components/ui/navigation-menu"

/** Who may see each page. */
type Access = { schedules: boolean; edits: boolean; templates: boolean }

/** The pages for running services. Edit the titles, icons, descriptions and links here. */
const PAGES: {
  title: string
  description: string
  icon: LucideIcon
  to: LinkProps["to"]
  /** Left out, everyone sees it. */
  needs?: keyof Access
}[] = [
  {
    title: "Lineup",
    description: "View multiple Services side by side and group-schedule people.",
    icon: TableIcon,
    to: "/serving/lineup",
    needs: "schedules",
  },
  {
    title: "Templates",
    description: "Lists all the Service Templates for managing teams and team volunteers.",
    icon: LayoutTemplateIcon,
    to: "/serving/templates",
    needs: "templates",
  },
  {
    title: "Service Items",
    description: "Manage Service Items, which are things like notices and Songs.",
    icon: ListOrderedIcon,
    to: "/serving/order-items",
    needs: "edits",
  },
  {
    title: "Sermon series",
    description: "Current and past Sermon Series and the services that were part of them.",
    icon: BookOpenIcon,
    to: "/serving/series",
  },
]

export function ServingMenu({ className, ...access }: Access & { className?: string }) {
  return (
    // No shared viewport, so the list opens under its own button.
    <NavigationMenu viewport={false} className={className}>
      <NavigationMenuList>
        <NavigationMenuItem>
          {/* The same Button as My Serving, so none of the menu's own trigger styles apply. */}
          <NavigationMenuPrimitive.Trigger asChild>
            <Button variant="outline" className="group text-app-serving hover:bg-accent">
              <Settings2Icon />
              Manage
              <ChevronDownIcon className="transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </NavigationMenuPrimitive.Trigger>
          {/* Lined up with the button's right edge, as the button is at the right of the page. */}
          <NavigationMenuContent className="absolute right-0 left-auto z-50 w-72 md:w-80">
            <ul className="flex flex-col gap-1">
              {PAGES.filter(({ needs }) => !needs || access[needs]).map(
                ({ title, description, icon: Icon, to }) => (
                  <li key={title}>
                    <NavigationMenuLink asChild>
                      <Link to={to} className="flex-row items-start gap-3">
                        <Icon aria-hidden="true" className="mt-0.5" />
                        <span className="flex flex-col gap-1">
                          <span className="font-medium">{title}</span>
                          <span className="text-muted-foreground">{description}</span>
                        </span>
                      </Link>
                    </NavigationMenuLink>
                  </li>
                ),
              )}
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  )
}
