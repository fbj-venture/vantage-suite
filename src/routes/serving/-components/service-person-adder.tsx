import { useQuery } from "@tanstack/react-query"
import { PlusIcon } from "lucide-react"
import { useRef, useState } from "react"

import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import { Input } from "#/components/ui/input"
import { matchingPeople } from "#/lib/service-rules"
import { useDebounced } from "#/lib/use-debounced"
import { useListKeyboard } from "#/lib/use-list-keyboard"
import { searchServicePeople } from "./service-detail.fn"

type Candidate = { personId: string; name: string; isChild: boolean; unavailable?: boolean }

/**
 * A button that opens the list of people for a role: the template role's people (`pool`) first,
 * then a name search for anyone else. `held` already have the role.
 */
export function ServicePersonAdder({
  roleName,
  serviceId,
  unavailable,
  pool,
  held,
  onPick,
  open,
  onOpenChange,
  disabled,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  roleName: string
  serviceId: string
  /** Who is blocked out on the service's date, by person. */
  unavailable: Record<string, string | null>
  pool: Candidate[]
  held: string[]
  onPick: (person: Candidate) => void
  /** While the role itself is not yet saved. */
  disabled?: boolean
}) {
  const [text, setText] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const keyboard = useListKeyboard(inputRef)

  const typed = text.trim()
  const term = useDebounced(text, 200).trim()
  const { data } = useQuery({
    queryKey: ["serving", "service-people", serviceId, term],
    queryFn: () => searchServicePeople({ data: { serviceId, text: term } }),
    enabled: term !== "",
  })
  // Only once they are for what is in the box, so a stale list is never offered.
  const found = typed !== "" && term === typed ? data : undefined
  const listed = matchingPeople(pool, typed).filter((p) => !held.includes(p.personId))
  const others = (found ?? []).filter(
    (p) => !held.includes(p.personId) && !pool.some((q) => q.personId === p.personId),
  )
  const offered = [...listed, ...others]
  // Listed, so the reason a name cannot be picked is seen.
  const blocked = (p: Candidate) => p.unavailable || p.personId in unavailable

  function pick(person: Candidate) {
    if (blocked(person)) return
    const { personId, name, isChild } = person
    onPick({ personId, name, isChild })
    setText("")
    inputRef.current?.focus()
  }

  function close() {
    onOpenChange(false)
    setText("")
  }

  if (!open) {
    return (
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Add a person to ${roleName}`}
        disabled={disabled}
        onClick={() => onOpenChange(true)}
      >
        <PlusIcon />
        Person
      </Button>
    )
  }

  return (
    <div className="flex w-full max-w-xs flex-col gap-1">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          // Enter picks the first match of what was typed, never just the top of the list.
          const first = offered.find((p) => !blocked(p))
          if (typed && first) pick(first)
        }}
      >
        <Input
          ref={inputRef}
          autoFocus
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") close()
            else keyboard.onInputKeyDown(event)
          }}
          placeholder="Type a name"
          aria-label={`Add a person to ${roleName}`}
          autoComplete="off"
        />
        <Button type="button" variant="ghost" onClick={close}>
          Done
        </Button>
      </form>
      {offered.length > 0 && (
        <ul className="flex max-h-64 flex-col divide-y overflow-y-auto rounded-md border text-sm">
          {offered.map((person, index) => (
            <li key={person.personId}>
              <button
                type="button"
                {...keyboard.itemProps(index)}
                onClick={() => pick(person)}
                aria-disabled={blocked(person)}
                className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left outline-none hover:bg-accent focus-visible:bg-accent aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground"
              >
                <span className="min-w-0 truncate">{person.name}</span>
                <span className="flex gap-1">
                  {blocked(person) && <Badge variant="destructive">Unavailable</Badge>}
                  {person.isChild && <Badge variant="secondary">Child</Badge>}
                  {pool.length > 0 && index >= listed.length && (
                    <Badge variant="outline">Not on template</Badge>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {(found || typed === "") && offered.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {typed === "" ? "Type a name to search." : `Nobody else matches “${typed}”.`}
        </p>
      )}
    </div>
  )
}
