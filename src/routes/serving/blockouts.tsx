import { useQuery } from "@tanstack/react-query"
import { createFileRoute, redirect } from "@tanstack/react-router"
import { useRef, useState } from "react"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Button } from "#/components/ui/button"
import { Input } from "#/components/ui/input"
import { useDebounced } from "#/lib/use-debounced"
import { useListKeyboard } from "#/lib/use-list-keyboard"
import { getAppUser } from "#/permissions/app-access"
import { canSchedule, defineServingPermissions } from "#/permissions/serving-permissions"
import { myPermissionsQuery } from "#/server/permissions.queries"
import { BlockoutList } from "./-components/blockout-list"
import {
  deletePersonBlockout,
  getPersonBlockouts,
  savePersonBlockout,
  searchBlockoutPeople,
} from "./-components/blockouts.fn"

/**
 * Anyone's blockout dates, for schedulers: `beforeLoad` turns others away. The server functions
 * check too.
 */
export const Route = createFileRoute("/serving/blockouts")({
  beforeLoad: async ({ context }) => {
    const user = await getAppUser(context.queryClient, "serving")
    const permissions = await context.queryClient.query(myPermissionsQuery(user.id))
    if (!canSchedule(defineServingPermissions(permissions.serving))) {
      throw redirect({ to: "/serving" })
    }
  },
  component: BlockoutsPage,
})

type Found = { personId: string; name: string }

function BlockoutsPage() {
  const [text, setText] = useState("")
  const [person, setPerson] = useState<Found>()
  const inputRef = useRef<HTMLInputElement>(null)
  const keyboard = useListKeyboard(inputRef)

  const typed = text.trim()
  const term = useDebounced(text, 200).trim()
  const { data } = useQuery({
    queryKey: ["serving", "blockout-people", term],
    queryFn: () => searchBlockoutPeople({ data: { text: term } }),
    enabled: term !== "",
  })
  // Only once they are for what is in the box, so a stale list is never offered.
  const found = typed !== "" && term === typed ? data : undefined

  function pick({ personId, name }: Found) {
    setPerson({ personId, name })
    setText("")
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <AppBreadcrumb parent="/serving" current="Blockout dates" />
      <h1 className="font-display text-2xl font-bold">Blockout dates</h1>
      <form
        className="flex max-w-xs flex-col gap-1"
        onSubmit={(event) => {
          event.preventDefault()
          if (found?.[0]) pick(found[0])
        }}
      >
        <Input
          ref={inputRef}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={keyboard.onInputKeyDown}
          placeholder="Find a person"
          aria-label="Find a person"
          autoComplete="off"
        />
        {found && found.length > 0 && (
          <ul className="flex flex-col divide-y rounded-md border text-sm">
            {found.map((match, index) => (
              <li key={match.personId}>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full justify-start"
                  {...keyboard.itemProps(index)}
                  onClick={() => pick(match)}
                >
                  {match.name}
                </Button>
              </li>
            ))}
          </ul>
        )}
        {found?.length === 0 && (
          <p className="text-sm text-muted-foreground">Nobody matches “{typed}”.</p>
        )}
      </form>
      {person && <PersonBlockouts person={person} />}
    </div>
  )
}

function PersonBlockouts({ person: { personId, name } }: { person: Found }) {
  const { data, isError } = useQuery({
    queryKey: ["serving", "blockouts", personId],
    queryFn: () => getPersonBlockouts({ data: { personId } }),
  })

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-display text-sm font-semibold">{name}</h2>
      {isError ? (
        <p role="alert" className="text-sm text-destructive">
          Their blockout dates could not be loaded.
        </p>
      ) : !data ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <BlockoutList
          name={name}
          blockouts={data}
          save={(values) => savePersonBlockout({ data: { personId, ...values } })}
          remove={(id) => deletePersonBlockout({ data: { personId, id } })}
        />
      )}
    </section>
  )
}
