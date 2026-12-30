import { useQuery, useQueryClient } from "@tanstack/react-query"
import { LinkIcon, SearchIcon, UserIcon } from "lucide-react"
import { useRef, useState, type RefObject } from "react"

import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog"
import { FieldError } from "#/components/ui/field"
import { Input } from "#/components/ui/input"
import { normaliseSearch } from "#/lib/search-text"
import { useDebounced } from "#/lib/use-debounced"
import { useListKeyboard } from "#/lib/use-list-keyboard"
import { searchAccountPeople, type AccountPerson } from "./account-people.fn"
import { linkPerson } from "./link-person.fn"

type LinkUser = { id: string; name: string }

function LinkPersonForm({
  user,
  searchRef,
  onDone,
}: {
  user: LinkUser
  searchRef: RefObject<HTMLInputElement | null>
  onDone: () => void
}) {
  const queryClient = useQueryClient()
  // Starts with the user's name, so the likely match is already listed.
  const [text, setText] = useState(user.name)
  const [chosen, setChosen] = useState<AccountPerson | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const keyboard = useListKeyboard(searchRef)
  const term = normaliseSearch(useDebounced(text))
  const { data: results, isError } = useQuery({
    queryKey: ["admin", "account-people", term, user.id],
    queryFn: () => searchAccountPeople({ data: { query: term, userId: user.id } }),
    enabled: term !== "",
  })

  async function link(person: AccountPerson) {
    setSaving(true)
    setError(null)
    try {
      const result = await linkPerson({ data: { userId: user.id, personId: person.id } })
      if (!result.ok) {
        setError(result.error)
        return
      }
      await queryClient.invalidateQueries({ queryKey: ["admin"] })
      onDone()
    } catch {
      setError("The link could not be saved. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  if (chosen) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm">
          Link the account <strong>{user.name}</strong> to the person <strong>{chosen.name}</strong>
          {chosen.email && ` (${chosen.email})`}?
        </p>
        {error && <FieldError>{error}</FieldError>}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => {
              setChosen(null)
              setError(null)
            }}
          >
            Back
          </Button>
          <Button type="button" disabled={saving} onClick={() => void link(chosen)}>
            {saving ? "Linking…" : "Link"}
          </Button>
        </DialogFooter>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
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
        <p className="text-sm text-muted-foreground">No active adult attendee matches “{term}”.</p>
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
            Cancel
          </Button>
        </DialogClose>
      </DialogFooter>
    </div>
  )
}

/** "Link to a person" button and its dialog, for an account that has no person. */
export function LinkPersonDialog({ user }: { user: LinkUser }) {
  const [open, setOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <LinkIcon />
          Link to a person
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          searchRef.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>Link {user.name} to a person</DialogTitle>
          <DialogDescription>Choose their record in People.</DialogDescription>
        </DialogHeader>
        {/* Content unmounts when the dialog closes, so the search starts fresh each time. */}
        <LinkPersonForm user={user} searchRef={searchRef} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}
