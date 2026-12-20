import { useSuspenseQuery } from "@tanstack/react-query"
import { UserIcon } from "lucide-react"
import { useState } from "react"

import { Badge } from "#/components/ui/badge"
import { ANNIVERSARY_LOOKBACK_DAYS, ANNIVERSARY_WINDOW_DAYS } from "#/lib/anniversaries"
import { daysAwayLabel } from "#/lib/birthdays"
import { formatBirthdate } from "#/lib/person-format"
import { anniversariesQuery } from "./dashboard.queries"
import { PersonDialog } from "./person-dialog"

/**
 * Who had a wedding anniversary in the last two days or has one in the next 30, earliest first:
 * their name, the date, the years married and how soon it is. Choosing a person opens their
 * details. Like the birthdays card, the day label is left off on phones to save room.
 */
export function AnniversariesCard() {
  const { data: anniversaries } = useSuspenseQuery(anniversariesQuery)
  // The person whose details are open, if any. One dialog serves every row.
  const [detailsFor, setDetailsFor] = useState<string | null>(null)

  return (
    <>
      {anniversaries.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No anniversaries in the last {ANNIVERSARY_LOOKBACK_DAYS} or next {ANNIVERSARY_WINDOW_DAYS}{" "}
          days.
        </p>
      ) : (
        <ul className="flex max-h-96 flex-col divide-y overflow-y-auto rounded-md border">
          {anniversaries.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                onClick={() => setDetailsFor(person.id)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent"
              >
                <UserIcon className="size-4 shrink-0 text-app-people" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate">{person.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {formatBirthdate({
                      birthYear: null,
                      birthMonth: person.month,
                      birthDay: person.day,
                    })}
                    {person.turns !== null &&
                      ` · ${person.turns} ${person.turns === 1 ? "year" : "years"}`}
                  </span>
                </span>
                <Badge
                  variant={person.daysAway === 0 ? "default" : "secondary"}
                  className="hidden sm:inline-flex"
                >
                  {daysAwayLabel(person.daysAway)}
                </Badge>
              </button>
            </li>
          ))}
        </ul>
      )}

      {detailsFor && (
        <PersonDialog
          personId={detailsFor}
          open
          onOpenChange={(open) => {
            if (!open) setDetailsFor(null)
          }}
        />
      )}
    </>
  )
}
