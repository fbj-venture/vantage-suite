import { useQuery } from "@tanstack/react-query"
import { SearchIcon, UserIcon } from "lucide-react"
import { useState, type RefObject } from "react"

import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import { DialogClose, DialogFooter } from "#/components/ui/dialog"
import { Input } from "#/components/ui/input"
import { normaliseSearch } from "#/lib/search-text"
import { useDebounced } from "#/lib/use-debounced"
import { useListKeyboard } from "#/lib/use-list-keyboard"
import { searchAccountPeople, type AccountPerson } from "./account-people.fn"
import { NewUserForm } from "./new-user-form"

/** Find a person in People, then create their account with their name and email filled in. */
export function SelectPerson({
  onDone,
  searchRef,
}: {
  onDone: () => void
  searchRef: RefObject<HTMLInputElement | null>
}) {
  const [text, setText] = useState("")
  const [chosen, setChosen] = useState<AccountPerson | null>(null)
  const keyboard = useListKeyboard(searchRef)
  const term = normaliseSearch(useDebounced(text))
  const { data: results, isError } = useQuery({
    queryKey: ["admin", "account-people", term],
    queryFn: () => searchAccountPeople({ data: { query: term } }),
    enabled: term !== "",
  })

  if (chosen) {
    return (
      <div className="flex flex-col gap-4">
        <Button
          type="button"
          variant="link"
          className="h-auto self-start p-0"
          onClick={() => setChosen(null)}
        >
          Choose a different person
        </Button>
        <NewUserForm key={chosen.id} person={chosen} onDone={onDone} />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Select an existing attendee to give them access to the system (active adult attendees are
        listed).
      </p>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={searchRef}
          type="search"
          value={text}
          onKeyDown={keyboard.onInputKeyDown}
          onChange={(event) => setText(event.target.value)}
          placeholder="Search by name"
          aria-label="Search people by name"
          autoComplete="off"
          className="pl-9"
        />
      </div>

      {term === "" ? null : isError ? (
        <p className="text-sm text-destructive">The search failed. Please try again.</p>
      ) : results === undefined ? (
        <p className="text-sm text-muted-foreground">Searching…</p>
      ) : results.length === 0 ? (
        <p className="text-sm text-muted-foreground">No one matches “{term}”.</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-md border">
          {results.map((person, index) => (
            <li key={person.id}>
              <button
                type="button"
                {...keyboard.itemProps(index)}
                disabled={person.hasAccount}
                onClick={() => setChosen(person)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent disabled:pointer-events-none disabled:text-muted-foreground"
              >
                <UserIcon className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">
                  {person.name}
                  <span className="ml-2 text-muted-foreground">{person.email || "No email"}</span>
                </span>
                {person.hasAccount && <Badge variant="secondary">Has account</Badge>}
              </button>
            </li>
          ))}
        </ul>
      )}

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Close
          </Button>
        </DialogClose>
      </DialogFooter>
    </div>
  )
}
