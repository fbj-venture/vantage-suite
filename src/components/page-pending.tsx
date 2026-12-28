import { useRouterState } from "@tanstack/react-router"
import { LayoutGridIcon } from "lucide-react"

import { APP_BRANDS } from "#/components/app-brands"

/** The icon of the app being headed to, pulsing. */
export function PendingMark({ pathname }: { pathname: string }) {
  const section = pathname.split("/")[1]
  const brand = Object.hasOwn(APP_BRANDS, section)
    ? APP_BRANDS[section as keyof typeof APP_BRANDS]
    : undefined
  const Icon = brand?.icon ?? LayoutGridIcon

  return (
    <div role="status" className="flex min-h-[50dvh] items-center justify-center">
      <Icon
        aria-hidden="true"
        // The glow is the icon's own colour, so it needs none of the app stylesheets.
        className={`size-16 animate-pulse filter-[drop-shadow(0_0_10px_color-mix(in_oklab,currentColor_55%,transparent))] motion-reduce:animate-none ${brand?.colour ?? "text-muted-foreground"}`}
      />
      <span className="sr-only">Loading</span>
    </div>
  )
}

/** Stands in for a page that is slow to load. The router decides when, see router.tsx. */
export function PagePending() {
  // Already the new location while its page loads.
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  return <PendingMark pathname={pathname} />
}
