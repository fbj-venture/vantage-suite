import { Link } from "@tanstack/react-router"

import { formatServiceDate } from "#/lib/service-schedule"
import { cn } from "#/lib/utils"
import { SeriesImage } from "./series-image"
import type { ServiceSummary } from "./services.fn"

/**
 * A service in the programme, linking to its page. `featured` is the larger form, for the next one.
 * The picture is its sermon series image.
 */
export function ServiceLink({
  service,
  featured = false,
}: {
  service: ServiceSummary
  featured?: boolean
}) {
  const sermon = [service.seriesTitle, service.sermonTitle].filter(Boolean).join(" · ")
  return (
    <Link
      to="/serving/services/$serviceId"
      params={{ serviceId: service.id }}
      className={cn(
        "flex items-center rounded-md outline-none hover:bg-accent focus-visible:bg-accent",
        featured ? "gap-4 border p-4" : "gap-3 px-3 py-2",
      )}
    >
      <SeriesImage
        url={service.imageUrl}
        className={featured ? "size-24 sm:h-28 sm:w-44" : "size-12"}
        iconClassName={featured ? "size-8" : "size-5"}
      />
      <span className="flex min-w-0 flex-col">
        <span className="text-sm text-muted-foreground">{formatServiceDate(service.startsAt)}</span>
        <span className={cn("font-medium", featured && "font-display text-xl font-bold")}>
          {service.title}
        </span>
        {sermon && <span className="text-sm text-muted-foreground">{sermon}</span>}
      </span>
    </Link>
  )
}
