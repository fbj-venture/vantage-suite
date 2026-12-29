import { useMutation, useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import {
  ArrowRightLeftIcon,
  HomeIcon,
  PencilIcon,
  StarIcon,
  UserMinusIcon,
  UserPlusIcon,
} from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog"
import { Input } from "#/components/ui/input"
import { HOUSEHOLD_NAME_MAX, HouseholdNameSchema } from "#/lib/household-edit"
import * as v from "valibot"
import { useDebounced } from "#/lib/use-debounced"
import { shortName } from "#/lib/person-format"
import { householdSearchQuery, searchPeopleQuery } from "../-dashboard/dashboard.queries"
import { normaliseSearch } from "#/lib/search-text"
import {
  addToHousehold,
  makeMainHousehold,
  moveHousehold,
  removeFromHousehold,
  renameHousehold,
  setPrimaryContact,
} from "./household.fn"
import type { PersonDetails } from "./person-details.fn"
import { useEditControls } from "./person-edit-controls"
import { PersonThumbnail } from "./person-thumbnail"

type Home = PersonDetails["households"][number]

/**
 * The Household tab: every household the person belongs to (their main one marked when there is
 * more than one), with its members and primary contact. From here the person can be moved to
 * another household (or a new one) along with chosen family members, added to a second household,
 * made a member of nothing, or have their main household changed; members can be added and
 * removed, and a primary contact chosen. Unlike the other tabs each change is saved straight away
 * (there is no Save button), because each is one small change; `onChanged` runs after it is stored
 * so the page can reload.
 */
export function PersonEditHouseholdTab({
  person,
  onChanged,
}: {
  person: PersonDetails
  onChanged: () => Promise<void>
}) {
  const homes = person.households
  const { requestClose } = useEditControls()
  // The household being moved out of, while its confirmation is open ("none" = not in one yet).
  const [moving, setMoving] = useState<Home | "none" | null>(null)
  // The household whose name is being changed.
  const [renaming, setRenaming] = useState<Home | null>(null)

  const change = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: async () => {
      await onChanged()
    },
    onError: () => toast.error("That could not be saved. Please try again."),
  })

  const addMember = (home: Home, personId: string, name: string) =>
    change.mutate(async () => {
      await addToHousehold({ data: { personId, householdId: home.id } })
      toast.success(`${name} added to ${home.name}`)
    })

  const removeMember = (home: Home, personId: string, name: string) =>
    change.mutate(async () => {
      await removeFromHousehold({ data: { personId, householdId: home.id } })
      toast.success(`${name} removed from ${home.name}`)
    })

  const makePrimary = (home: Home, personId: string, name: string) =>
    change.mutate(async () => {
      await setPrimaryContact({ data: { householdId: home.id, personId } })
      toast.success(`${name} is now the primary contact`)
    })

  const makeMain = (home: Home) =>
    change.mutate(async () => {
      await makeMainHousehold({ data: { personId: person.id, householdId: home.id } })
      toast.success(`${home.name} is now ${shortName(person)}'s main household`)
    })

  const joinAnother = (householdId: string, name: string) =>
    change.mutate(async () => {
      await addToHousehold({ data: { personId: person.id, householdId } })
      toast.success(`${shortName(person)} added to ${name}`)
    })

  return (
    <div className="flex flex-col gap-6">
      {homes.length === 0 && <p className="text-sm text-muted-foreground">Not in a household.</p>}

      {homes.map((home) => (
        <section key={home.id} className="flex flex-col gap-3 rounded-md border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold">
              <HomeIcon className="size-4 shrink-0 text-primary" />
              {home.name}
            </h3>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              disabled={change.isPending}
              aria-label={`Edit the name of ${home.name}`}
              title="Edit household name"
              onClick={() => setRenaming(home)}
            >
              <PencilIcon className="text-primary" />
            </Button>
            {homes.length > 1 && home.isMain && <Badge variant="outline">Main household</Badge>}
            <div className="ml-auto flex flex-wrap gap-2">
              {homes.length > 1 && !home.isMain && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={change.isPending}
                  onClick={() => makeMain(home)}
                >
                  Make main
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={change.isPending}
                onClick={() => setMoving(home)}
              >
                <ArrowRightLeftIcon />
                Move {shortName(person)}…
              </Button>
              {/* Out of this one, into nothing: they may belong to no household. */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={change.isPending}
                onClick={() => removeMember(home, person.id, shortName(person))}
              >
                <UserMinusIcon />
                Remove from household
              </Button>
            </div>
          </div>

          <ul className="flex flex-col divide-y rounded-md border text-sm">
            {home.members.map((member) => {
              const name = shortName(member)
              const isPrimary = member.id === home.primaryContactId
              return (
                <li key={member.id} className="flex items-center gap-2 px-3 py-1.5">
                  <PersonThumbnail thumbnail={member.photoThumbnail} />
                  <span className="min-w-0 flex-1 truncate">
                    {member.id === person.id ? (
                      <>
                        <span className="font-medium">{name}</span>
                        <span className="text-muted-foreground"> (this person)</span>
                      </>
                    ) : (
                      <Link
                        to="/people/$personId/edit"
                        search={true}
                        params={{ personId: member.id }}
                        title={`Edit ${name}`}
                      >
                        {name}
                      </Link>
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
                    onClick={() => makePrimary(home, member.id, name)}
                  >
                    <StarIcon className={isPrimary ? "fill-current text-app-people" : undefined} />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={change.isPending}
                    aria-label={`Remove ${name} from ${home.name}`}
                    title="Remove from this household"
                    onClick={() => removeMember(home, member.id, name)}
                  >
                    <UserMinusIcon />
                  </Button>
                </li>
              )
            })}
          </ul>

          <div className="flex flex-col gap-2">
            <h4 className="text-xs font-semibold text-muted-foreground">Add a member</h4>
            <PeoplePicker
              exclude={home.members.map((member) => member.id)}
              disabled={change.isPending}
              onPick={(personId, name) => addMember(home, personId, name)}
            />
            <p className="text-xs text-muted-foreground">
              They are added to this household and keep any other household they belong to.
            </p>
          </div>
        </section>
      ))}

      <section className="flex flex-col gap-2">
        <h3 className="font-display text-sm font-semibold">
          {homes.length > 0
            ? `${shortName(person)} also belongs to another household`
            : `Put ${shortName(person)} in a household`}
        </h3>
        <HouseholdPicker
          exclude={homes.map((home) => home.id)}
          disabled={change.isPending}
          onPick={joinAnother}
        />
        {homes.length === 0 && (
          <div>
            <Button type="button" variant="outline" size="sm" onClick={() => setMoving("none")}>
              <UserPlusIcon />
              Start a new household
            </Button>
          </div>
        )}
      </section>

      <div className="flex">
        <Button type="button" variant="outline" onClick={requestClose}>
          Close
        </Button>
      </div>

      {renaming && (
        <RenameDialog home={renaming} onClose={() => setRenaming(null)} onRenamed={onChanged} />
      )}

      {moving && (
        <MoveDialog
          person={person}
          from={moving === "none" ? null : moving}
          onClose={() => setMoving(null)}
          onMoved={onChanged}
        />
      )}
    </div>
  )
}

/** A small dialog for changing a household's name, checked with the same rule as the server. */
function RenameDialog({
  home,
  onClose,
  onRenamed,
}: {
  home: Home
  onClose: () => void
  onRenamed: () => Promise<void>
}) {
  const [name, setName] = useState(home.name)
  const [problem, setProblem] = useState<string | null>(null)

  const rename = useMutation({
    mutationFn: (value: string) => renameHousehold({ data: { householdId: home.id, name: value } }),
    onSuccess: async () => {
      toast.success("Household renamed")
      await onRenamed()
      onClose()
    },
    onError: () => toast.error("The household could not be renamed. Please try again."),
  })

  function submit() {
    const result = v.safeParse(HouseholdNameSchema, name)
    if (!result.success) {
      setProblem(result.issues[0]?.message ?? "Enter a name for the household")
      return
    }
    if (result.output === home.name) {
      onClose()
      return
    }
    setProblem(null)
    rename.mutate(result.output)
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !rename.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PencilIcon className="size-5 shrink-0 text-primary" />
            Edit household name
          </DialogTitle>
          <DialogDescription>This renames the household for everyone in it.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="household-name" className="text-sm font-medium">
              Household name
            </label>
            <Input
              id="household-name"
              value={name}
              maxLength={HOUSEHOLD_NAME_MAX}
              aria-invalid={problem !== null}
              autoFocus
              onChange={(event) => setName(event.target.value)}
            />
            {problem && (
              <p role="alert" className="text-sm text-destructive">
                {problem}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={rename.isPending} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={rename.isPending}>
              {rename.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * The confirmation for moving a person out of a household into another (chosen from a search) or
 * a new one (named). The others in the old household can come along; children start ticked. It says
 * plainly what will change before anything is saved.
 */
function MoveDialog({
  person,
  from,
  onClose,
  onMoved,
}: {
  person: PersonDetails
  from: Home | null
  onClose: () => void
  onMoved: () => Promise<void>
}) {
  const others = (from?.members ?? []).filter((member) => member.id !== person.id)
  const [destination, setDestination] = useState<{ id: string; name: string } | null>(null)
  const [makeNew, setMakeNew] = useState(false)
  const [newName, setNewName] = useState("")
  const [along, setAlong] = useState<string[]>(
    others.filter((member) => member.isChild).map((member) => member.id),
  )

  const toName = makeNew ? newName.trim() : destination?.name
  const ready = makeNew ? newName.trim().length > 0 : destination !== null
  const bringing = others.filter((member) => along.includes(member.id))
  const wasPrimary = from !== null && from.primaryContactId === person.id

  const move = useMutation({
    mutationFn: () =>
      moveHousehold({
        data: {
          personId: person.id,
          fromHouseholdId: from?.id ?? null,
          destination: makeNew ? { newName: newName.trim() } : { householdId: destination!.id },
          alsoMoveIds: along,
        },
      }),
    onSuccess: async () => {
      toast.success(`${shortName(person)} moved to ${toName}`)
      await onMoved()
      onClose()
    },
    onError: () => toast.error("They could not be moved. Please try again."),
  })

  return (
    <Dialog open onOpenChange={(open) => !open && !move.isPending && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeftIcon className="size-5 shrink-0 text-primary" />
            {from ? `Move ${shortName(person)}` : "Start a new household"}
          </DialogTitle>
          <DialogDescription>
            {from ? `Out of ${from.name}, into:` : "Choose a household or make a new one."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {makeNew ? (
            <div className="flex flex-col gap-2">
              <label htmlFor="new-household-name" className="text-sm font-medium">
                New household name
              </label>
              <Input
                id="new-household-name"
                value={newName}
                maxLength={HOUSEHOLD_NAME_MAX}
                placeholder="For example: Smith"
                onChange={(event) => setNewName(event.target.value)}
              />
              <div>
                <Button type="button" variant="ghost" size="sm" onClick={() => setMakeNew(false)}>
                  Choose an existing household instead
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {destination ? (
                <p className="flex items-center gap-2 text-sm">
                  <HomeIcon className="size-4 text-primary" />
                  <span className="font-medium">{destination.name}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setDestination(null)}
                  >
                    Change
                  </Button>
                </p>
              ) : (
                <HouseholdPicker
                  exclude={[
                    ...(from ? [from.id] : []),
                    ...person.households.map((home) => home.id),
                  ]}
                  disabled={move.isPending}
                  onPick={(id, name) => setDestination({ id, name })}
                />
              )}
              <div>
                <Button type="button" variant="ghost" size="sm" onClick={() => setMakeNew(true)}>
                  Start a new household instead
                </Button>
              </div>
            </div>
          )}

          {others.length > 0 && (
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-sm font-medium">Bring along</legend>
              {others.map((member) => (
                <label key={member.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={along.includes(member.id)}
                    onChange={(event) =>
                      setAlong((all) =>
                        event.target.checked
                          ? [...all, member.id]
                          : all.filter((id) => id !== member.id),
                      )
                    }
                  />
                  {shortName(member)}
                  {member.isChild && <Badge variant="outline">Child</Badge>}
                </label>
              ))}
            </fieldset>
          )}

          {ready && (
            <div role="status" className="rounded-md border bg-muted/40 p-3 text-sm">
              <p>
                <span className="font-medium">
                  {[shortName(person), ...bringing.map((member) => shortName(member))].join(", ")}
                </span>{" "}
                {from ? `will leave ${from.name} and join ` : "will join "}
                <span className="font-medium">{toName}</span>
                {makeNew ? " (a new household)" : ""}.
              </p>
              {wasPrimary && (
                <p className="mt-1 text-muted-foreground">
                  {shortName(person)} is {from!.name}'s primary contact, so it will be left without
                  one until you choose another.
                </p>
              )}
              {bringing.some((member) => member.id === from?.primaryContactId) && (
                <p className="mt-1 text-muted-foreground">
                  {from!.name}'s primary contact is moving too, so it will be left without one.
                </p>
              )}
              {person.households.length > 1 && from?.isMain && (
                <p className="mt-1 text-muted-foreground">
                  {toName} becomes {shortName(person)}'s main household.
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" disabled={move.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={!ready || move.isPending} onClick={() => move.mutate()}>
            {move.isPending ? "Moving…" : "Move"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
  exclude?: readonly string[]
  disabled: boolean
  onPick: (householdId: string, name: string) => void
}) {
  const [text, setText] = useState("")
  const term = useDebounced(text).trim()
  const { data } = useQuery({ ...householdSearchQuery(term), enabled: term.length > 0 })
  const results = (data ?? []).filter((found) => !exclude?.includes(found.id))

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
