import { useSuspenseQuery } from "@tanstack/react-query"
import { UserIcon } from "lucide-react"
import { useState } from "react"

import { Badge } from "#/components/ui/badge"
import { BIRTHDAY_LOOKBACK_DAYS, BIRTHDAY_WINDOW_DAYS, daysAwayLabel } from "#/lib/birthdays"
import { formatBirthdate } from "#/lib/person-format"
import { birthdaysQuery } from "./dashboard.queries"
import { PersonDialog } from "./person-dialog"

/**
 * Who had a birthday in the last two days or has one in the next 30, earliest first: their name, the date, the age they turn
 * (when their birth year is known) and how soon it is. Choosing a person opens their details.
 */
export function BirthdaysCard() {
  const { data: birthdays } = useSuspenseQuery(birthdaysQuery)
  // The person whose details are open, if any. One dialog serves every row.
  const [detailsFor, setDetailsFor] = useState<string | null>(null)

  return (
    <>
      {birthdays.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No birthdays in the last {BIRTHDAY_LOOKBACK_DAYS} or next {BIRTHDAY_WINDOW_DAYS} days.
        </p>
      ) : (
        <ul className="flex max-h-96 flex-col divide-y overflow-y-auto rounded-md border">
          {birthdays.map((person) => (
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
                      ` · ${person.daysAway < 0 ? "turned" : "turns"} ${person.turns}`}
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
