import type { ReactNode } from "react"

import { Badge } from "#/components/ui/badge"
import { cn } from "#/lib/utils"

/** How many days ahead a date gets the warning colour. */
const WARNING_DAYS = 3

/** The badge for a coming date: the danger colour today, the warning colour in the next few days. */
export function SoonBadge({
  daysAway,
  className,
  children,
}: {
  daysAway: number
  className?: string
  children: ReactNode
}) {
  const soon = daysAway > 0 && daysAway <= WARNING_DAYS
  return (
    <Badge
      variant={daysAway === 0 ? "destructive" : "secondary"}
      // Dark text, as white does not read on amber.
      className={cn(soon && "bg-amber-500 text-black", className)}
    >
      {children}
    </Badge>
  )
}
