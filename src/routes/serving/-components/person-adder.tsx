import { useQuery } from "@tanstack/react-query"
import { PlusIcon } from "lucide-react"
import { useRef, useState } from "react"

import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import { Input } from "#/components/ui/input"
import { useDebounced } from "#/lib/use-debounced"
import type { NewPerson } from "#/lib/roster-changes"
import { useListKeyboard } from "#/lib/use-list-keyboard"
import { templatePeopleOptions } from "./templates.queries"

/** A button that opens a name search, to add people to a role. `held` already have the role. */
export function PersonAdder({
  roleName,
  held,
  onPick,
  disabled,
}: {
  /** While the role itself is not yet saved. */
  disabled?: boolean
  roleName: string
  held: string[]
  onPick: (person: NewPerson) => void
}) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const keyboard = useListKeyboard(inputRef)

  const typed = text.trim()
  const term = useDebounced(text, 200).trim()
  const { data } = useQuery({ ...templatePeopleOptions(term), enabled: term !== "" })
  // Only once they are for what is in the box, so a stale list is never offered.
  const found = typed !== "" && term === typed ? data : undefined
  const offered = (found ?? []).filter((person) => !held.includes(person.id))

  function pick({ id, name, isChild }: { id: string; name: string; isChild: boolean }) {
    onPick({ personId: id, name, isChild })
    setText("")
    inputRef.current?.focus()
  }

  function close() {
    setOpen(false)
    setText("")
  }

  if (!open) {
    return (
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Add a person to ${roleName}`}
        disabled={disabled}
        onClick={() => setOpen(true)}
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
          if (offered[0]) pick(offered[0])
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
        <ul className="flex flex-col divide-y rounded-md border text-sm">
          {offered.map((person, index) => (
            <li key={person.id}>
              <button
                type="button"
                {...keyboard.itemProps(index)}
                onClick={() => pick(person)}
                className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <span className="min-w-0 truncate">{person.name}</span>
                {person.isChild && <Badge variant="secondary">Child</Badge>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {found && offered.length === 0 && (
        <p className="text-sm text-muted-foreground">Nobody else matches “{typed}”.</p>
      )}
    </div>
  )
}
