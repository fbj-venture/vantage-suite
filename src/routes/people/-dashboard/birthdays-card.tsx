import { useSuspenseQuery } from "@tanstack/react-query"
import { UserIcon } from "lucide-react"
import { useNavigate } from "@tanstack/react-router"

import { Badge } from "#/components/ui/badge"
import { BIRTHDAY_LOOKBACK_DAYS, BIRTHDAY_WINDOW_DAYS, daysAwayLabel } from "#/lib/birthdays"
import { formatUpcomingDate } from "#/lib/person-format"
import { birthdaysQuery } from "./dashboard.queries"

/** How soon it is, with the age they turn when it is known: "Tomorrow · turns 55". */
function badgeLabel(person: { daysAway: number; turns: number | null }) {
  const soon = daysAwayLabel(person.daysAway)
  if (person.turns === null) return soon
  return `${soon} · ${person.daysAway < 0 ? "turned" : "turns"} ${person.turns}`
}

/**
 * Who had a birthday in the last two days or has one in the next 30, earliest first: their name, the date, the age they turn
 * (when their birth year is known) and how soon it is. Choosing a person opens their details.
 */
export function BirthdaysCard() {
  const { data: birthdays } = useSuspenseQuery(birthdaysQuery)
  const navigate = useNavigate()
  const showDetails = (personId: string) =>
    void navigate({ to: "/people/$personId", params: { personId } })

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
                onClick={() => showDetails(person.id)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent"
              >
                <UserIcon className="size-4 shrink-0 text-app-people" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate">{person.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {formatUpcomingDate(person.daysAway)}
                  </span>
                  {/* On a phone the badge goes on a line of its own under the date. */}
                  <span className="mt-1 flex sm:hidden">
                    <Badge variant={person.daysAway === 0 ? "default" : "secondary"}>
                      {badgeLabel(person)}
                    </Badge>
                  </span>
                </span>
                <Badge
                  variant={person.daysAway === 0 ? "default" : "secondary"}
                  className="hidden sm:inline-flex"
                >
                  {badgeLabel(person)}
                </Badge>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
