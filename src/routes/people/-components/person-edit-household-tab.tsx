import { useMutation, useQuery } from "@tanstack/react-query"
import { StarIcon, UserMinusIcon, UserPlusIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import { Input } from "#/components/ui/input"
import { useDebounced } from "#/lib/use-debounced"
import { shortName } from "#/lib/person-format"
import { householdSearchQuery, searchPeopleQuery } from "../-dashboard/dashboard.queries"
import { normaliseSearch } from "../-dashboard/search-text"
import type { PersonDetails } from "./person-details.fn"
import { useEditControls } from "./person-edit-controls"
import { setPersonHousehold, setPrimaryContact } from "./person-edit.fn"

/**
 * The Household tab: who is in the person's household, with the primary contact marked. Members
 * can be added and removed, the primary contact chosen, and the person moved to another
 * household. Unlike the other tabs each change is saved straight away (there is no Save button),
 * because each is one small change; `onChanged` runs after it is stored so the dialog can reload.
 */
export function PersonEditHouseholdTab({
  person,
  onChanged,
}: {
  person: PersonDetails
  onChanged: () => Promise<void>
}) {
  const home = person.household
  const { requestClose } = useEditControls()

  const change = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: async () => {
      await onChanged()
    },
    onError: () => toast.error("That could not be saved. Please try again."),
  })

  const addMember = (personId: string, name: string) =>
    change.mutate(async () => {
      await setPersonHousehold({ data: { personId, householdId: home?.id ?? null } })
      toast.success(`${name} added to ${home?.name}`)
    })

  const removeMember = (personId: string, name: string) =>
    change.mutate(async () => {
      await setPersonHousehold({ data: { personId, householdId: null } })
      toast.success(`${name} removed from ${home?.name}`)
    })

  const makePrimary = (personId: string, name: string) =>
    change.mutate(async () => {
      if (!home) return
      await setPrimaryContact({ data: { householdId: home.id, personId } })
      toast.success(`${name} is now the primary contact`)
    })

  const moveTo = (householdId: string, name: string) =>
    change.mutate(async () => {
      await setPersonHousehold({ data: { personId: person.id, householdId } })
      toast.success(`${shortName(person)} moved to ${name}`)
    })

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h3 className="font-display text-sm font-semibold">
          {home ? `Household: ${home.name}` : "Household"}
        </h3>
        {home ? (
          <ul className="flex flex-col divide-y rounded-md border text-sm">
            {home.members.map((member) => {
              const name = shortName(member)
              const isPrimary = member.id === home.primaryContactId
              return (
                <li key={member.id} className="flex items-center gap-2 px-3 py-1.5">
                  <span className="min-w-0 flex-1 truncate">
                    <span className={member.id === person.id ? "font-medium" : undefined}>
                      {name}
                    </span>
                    {member.id === person.id && (
                      <span className="text-muted-foreground"> (this person)</span>
                    )}
                  </span>
                  {member.isChild && <Badge variant="outline">Child</Badge>}
                  {!member.isActive && <Badge variant="secondary">Inactive</Badge>}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={isPrimary || change.isPending}
                    aria-pressed={isPrimary}
                    aria-label={
                      isPrimary
                        ? `${name} is the primary contact`
                        : `Make ${name} the primary contact`
                    }
                    title={isPrimary ? "Primary contact" : "Make primary contact"}
                    onClick={() => makePrimary(member.id, name)}
                  >
                    <StarIcon className={isPrimary ? "fill-current text-app-people" : undefined} />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={change.isPending}
                    aria-label={`Remove ${name} from the household`}
                    title="Remove from household"
                    onClick={() => removeMember(member.id, name)}
                  >
                    <UserMinusIcon />
                  </Button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Not in a household.</p>
        )}
      </section>

      {home && (
        <section className="flex flex-col gap-2">
          <h3 className="font-display text-sm font-semibold">Add a member</h3>
          <PeoplePicker
            exclude={home.members.map((member) => member.id)}
            disabled={change.isPending}
            onPick={addMember}
          />
          <p className="text-xs text-muted-foreground">
            Someone who is in another household is moved here.
          </p>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="font-display text-sm font-semibold">
          {home
            ? `Move ${shortName(person)} to another household`
            : `Put ${shortName(person)} in a household`}
        </h3>
        <HouseholdPicker exclude={home?.id} disabled={change.isPending} onPick={moveTo} />
      </section>

      <div className="flex">
        <Button type="button" variant="outline" onClick={requestClose}>
          Close
        </Button>
      </div>
    </div>
  )
}

/** A search box for people, with a short list of matches to pick from. */
function PeoplePicker({
  exclude,
  disabled,
  onPick,
}: {
  exclude: readonly string[]
  disabled: boolean
  onPick: (personId: string, name: string) => void
}) {
  const [text, setText] = useState("")
  const term = normaliseSearch(useDebounced(text))
  const { data } = useQuery({ ...searchPeopleQuery(term, true), enabled: term.length > 0 })
  const results = (data ?? []).filter((found) => !exclude.includes(found.id))

  return (
    <div className="flex flex-col gap-2">
      <Input
        type="search"
        aria-label="Search for a person to add"
        placeholder="Search by name"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {term && results.length === 0 && data && (
        <p className="text-sm text-muted-foreground">No one found.</p>
      )}
      {results.length > 0 && (
        <ul className="flex flex-col divide-y rounded-md border text-sm">
          {results.map((found) => (
            <li key={found.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onPick(found.id, found.name)
                  setText("")
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-accent disabled:opacity-60"
              >
                <UserPlusIcon className="size-4 shrink-0 text-app-people" />
                <span className="min-w-0 flex-1 truncate">{found.name}</span>
                {!found.isActive && <Badge variant="secondary">Inactive</Badge>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** A search box for households, with a short list of matches to pick from. */
function HouseholdPicker({
  exclude,
  disabled,
  onPick,
}: {
  exclude?: string
  disabled: boolean
  onPick: (householdId: string, name: string) => void
}) {
  const [text, setText] = useState("")
  const term = useDebounced(text).trim()
  const { data } = useQuery({ ...householdSearchQuery(term), enabled: term.length > 0 })
  const results = (data ?? []).filter((found) => found.id !== exclude)

  return (
    <div className="flex flex-col gap-2">
      <Input
        type="search"
        aria-label="Search for a household"
        placeholder="Search households by name"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {term && results.length === 0 && data && (
        <p className="text-sm text-muted-foreground">No households found.</p>
      )}
      {results.length > 0 && (
        <ul className="flex flex-col divide-y rounded-md border text-sm">
          {results.map((found) => (
            <li key={found.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onPick(found.id, found.name)
                  setText("")
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-accent disabled:opacity-60"
              >
                {found.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
