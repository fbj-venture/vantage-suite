import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { HomeIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import * as v from "valibot"

import { Spinner } from "#/components/spinner"
import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import { Input } from "#/components/ui/input"
import type { CameFrom } from "#/lib/came-from"
import { HOUSEHOLD_NAME_MAX, HouseholdNameSchema } from "#/lib/household-edit"
import { shortName } from "#/lib/person-format"
import type { householdWithMembers } from "#/server/household.query"
import { renameHousehold } from "./household.fn"
import { PersonThumbnail } from "./person-thumbnail"
import { primaryContactMutation } from "./primary-contact"

type Home = NonNullable<Awaited<ReturnType<typeof householdWithMembers>>>

/** A household's name, to change, and links to the people in it. For editors. */
export function HouseholdPage({ home, cameFrom }: { home: Home; cameFrom: CameFrom }) {
  const queryClient = useQueryClient()
  const [name, setName] = useState(home.name)
  const [problem, setProblem] = useState<string | null>(null)

  const rename = useMutation({
    mutationFn: (value: string) => renameHousehold({ data: { householdId: home.id, name: value } }),
    onSuccess: async (_result, value) => {
      setName(value)
      // The name shows on the list and on people's pages too.
      await queryClient.invalidateQueries({ queryKey: ["people"] })
      toast.success("Household renamed")
    },
    onError: () => toast.error("The household could not be renamed. Please try again."),
  })

  const primary = useMutation(primaryContactMutation(queryClient, home.id))

  function submit() {
    const result = v.safeParse(HouseholdNameSchema, name)
    if (!result.success) {
      setProblem(result.issues[0]?.message ?? "Enter a name for the household")
      return
    }
    setProblem(null)
    rename.mutate(result.output)
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="flex items-center gap-2 font-display text-2xl font-bold">
        <HomeIcon className="size-6 shrink-0 text-primary" />
        {home.name}
      </h1>

      <form
        noValidate
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        <label htmlFor="household-name" className="text-sm font-medium">
          Household name
        </label>
        <div className="flex gap-2">
          <Input
            id="household-name"
            value={name}
            maxLength={HOUSEHOLD_NAME_MAX}
            aria-invalid={problem !== null}
            className="max-w-sm"
            onChange={(event) => setName(event.target.value)}
          />
          <Button type="submit" disabled={rename.isPending || name.trim() === home.name}>
            {rename.isPending && <Spinner />}
            Save
          </Button>
        </div>
        {problem && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}
      </form>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">People</h2>
        <p className="text-sm text-muted-foreground">
          Pick the household's primary contact. The choice is saved at once.
        </p>
        {home.members.length === 0 ? (
          <p className="text-sm text-muted-foreground">No one is in this household.</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-md border text-sm">
            {home.members.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <input
                  type="radio"
                  name="primary-contact"
                  aria-label={`${shortName(member)} is the primary contact`}
                  checked={member.id === home.primaryContactId}
                  onChange={() => primary.mutate(member.id)}
                  className="size-4 cursor-pointer accent-primary"
                />
                <PersonThumbnail thumbnail={member.photoThumbnail} />
                <Link
                  to="/people/$personId/edit"
                  params={{ personId: member.id }}
                  search={{ from: "household", household: home.id, via: cameFrom }}
                >
                  {shortName(member)}
                </Link>
                {member.id === home.primaryContactId && <Badge>Primary contact</Badge>}
                {member.isChild && <Badge variant="outline">Child</Badge>}
                {!member.isActive && <Badge variant="secondary">Inactive</Badge>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
