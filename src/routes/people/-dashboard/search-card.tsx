import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { SearchIcon, UserIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { getRouteApi } from "@tanstack/react-router"

import { useCanEditPeople } from "#/permissions/use-people-ability"
import { Badge } from "#/components/ui/badge"
import { Input } from "#/components/ui/input"
import { EditPersonButton } from "./edit-person-button"
import { recentPeopleQuery, searchPeopleQuery } from "./dashboard.queries"
import { PersonDialog } from "./person-dialog"
import { recordSelectedPerson } from "./recent-people.fn"
import { normaliseSearch } from "./search-text"

const layout = getRouteApi("/people")

const DEBOUNCE_MS = 400

/** The text after waiting until it has stopped changing for a moment. */
function useDebounced(value: string) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [value])
  return debounced
}

/**
 * Find a person by name. Results appear as the user types. Choosing a result opens that person's
 * details and adds them to the recent people card; only choosing one does, not searching.
 * Inactive people are left out unless `includeInactive` is on; the switch for it is on the card's
 * title bar (see the dashboard page).
 *
 * Keyboard: Down from the search box goes to the first result. In the list, Up and Down move
 * between results, Up from the first goes back to the search box, and Down from the last loops
 * round to the first. Enter on a result chooses it.
 */
export function SearchCard({ includeInactive }: { includeInactive: boolean }) {
  const queryClient = useQueryClient()
  const user = layout.useLoaderData()
  const canEdit = useCanEditPeople(user.id)
  const [text, setText] = useState("")
  // The person whose details are open, if any.
  const [detailsFor, setDetailsFor] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])

  const term = normaliseSearch(useDebounced(text))
  const { data: results, isFetching } = useQuery({
    ...searchPeopleQuery(term, includeInactive),
    enabled: term !== "",
  })

  const select = useMutation({
    mutationFn: (personId: string) => recordSelectedPerson({ data: { personId } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: recentPeopleQuery.queryKey }),
    onError: () => toast.error("That could not be saved to your recent people."),
  })

  return (
    <div className="flex flex-col gap-3">
      <form role="search" onSubmit={(event) => event.preventDefault()} className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-app-people" />
        <Input
          ref={inputRef}
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && results && results.length > 0) {
              event.preventDefault()
              itemRefs.current[0]?.focus()
            }
          }}
          placeholder="Search by name"
          aria-label="Search people by name"
          autoComplete="off"
          className="pl-9"
        />
      </form>

      {term === "" ? null : results === undefined ? (
        <p className="text-sm text-muted-foreground">{isFetching ? "Searching…" : ""}</p>
      ) : results.length === 0 ? (
        <p className="text-sm text-muted-foreground">No one matches “{term}”.</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-md border">
          {results.map((person, index) => (
            <li key={person.id} className="flex items-center">
              <button
                type="button"
                ref={(element) => {
                  itemRefs.current[index] = element
                }}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault()
                    itemRefs.current[(index + 1) % results.length]?.focus()
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault()
                    if (index === 0) inputRef.current?.focus()
                    else itemRefs.current[index - 1]?.focus()
                  }
                }}
                onClick={() => {
                  select.mutate(person.id)
                  setDetailsFor(person.id)
                }}
                className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <UserIcon className="size-4 shrink-0 text-app-people" />
                <span className="min-w-0 flex-1 truncate">{person.name}</span>
                {!person.isActive && <Badge variant="secondary">Inactive</Badge>}
              </button>
              {canEdit && <EditPersonButton personId={person.id} name={person.name} />}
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
    </div>
  )
}
