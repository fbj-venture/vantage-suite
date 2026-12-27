import { Link } from "@tanstack/react-router"

import type { ReactNode } from "react"

import { formatServiceDate } from "#/lib/service-schedule"
import { cn } from "#/lib/utils"
import { SeriesImage } from "./series-image"
import type { ServiceSummary } from "./services.fn"

/**
 * A service in the programme, linking to its page. `featured` is the larger form, for the next one.
 * The picture is its sermon series image. `actions` sits at its right, outside the link.
 */
export function ServiceLink({
  service,
  featured = false,
  actions,
}: {
  service: ServiceSummary
  featured?: boolean
  actions?: ReactNode
}) {
  const sermon = [service.seriesTitle, service.sermonTitle].filter(Boolean).join(" · ")
  return (
    <div className={cn("flex items-center gap-1", featured && "rounded-md border pr-2")}>
      <Link
        to="/serving/services/$serviceId"
        params={{ serviceId: service.id }}
        className={cn(
          "flex min-w-0 flex-1 items-center rounded-md outline-none hover:bg-accent focus-visible:bg-accent",
          featured ? "gap-3 p-3 sm:gap-4 sm:p-4" : "gap-3 px-3 py-2",
        )}
      >
        <SeriesImage
          url={service.imageUrl}
          className={featured ? "size-20 sm:h-28 sm:w-44" : "aspect-video w-20"}
          iconClassName={featured ? "size-8" : "size-5"}
        />
        <span className="flex min-w-0 flex-col break-words">
          {/* On a phone the date stands as the title, and the title is only read out. */}
          <span
            className={cn(
              "text-sm text-muted-foreground max-sm:font-medium max-sm:text-primary",
              featured && "max-sm:font-display max-sm:text-sm max-sm:font-bold",
            )}
          >
            {formatServiceDate(service.startsAt)}
          </span>
          <span
            className={cn(
              "font-medium max-sm:sr-only",
              featured && "font-display text-lg font-bold sm:text-xl",
            )}
          >
            {service.title}
          </span>
          {sermon && (
            <span className={cn("text-sm text-muted-foreground", featured && "max-sm:text-xs")}>
              {sermon}
            </span>
          )}
        </span>
      </Link>
      {actions}
    </div>
  )
}
