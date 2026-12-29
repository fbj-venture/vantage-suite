import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import * as v from "valibot"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Badge } from "#/components/ui/badge"
import { parseCameFrom } from "#/lib/came-from"
import { fullName } from "#/lib/person-format"
import { EditPersonButton } from "../-dashboard/edit-person-button"
import { BackLink } from "../-components/back-link"
import { personDetailsQuery } from "../-components/person-details.queries"
import { PersonPhoto } from "../-components/person-photo"
import { PersonDetailsView } from "../-components/person-details-view"

const IdSchema = v.pipe(v.string(), v.uuid())

/**
 * A person's details, a page of its own. The dashboard cards, the household list and the edit
 * pencil all get here by client-side navigation (a link), so the back button returns to where the
 * user came from. Editing is its own page: `/people/$personId/edit`.
 */
export const Route = createFileRoute("/people/$personId/")({
  validateSearch: parseCameFrom,
  // Warm the cache so the page renders with data. A malformed id cannot be a person, so skip it.
  loader: ({ context, params }) =>
    v.is(IdSchema, params.personId)
      ? context.queryClient.query(personDetailsQuery(params.personId))
      : null,
  component: PersonPage,
})

function PersonPage() {
  const { personId } = Route.useParams()
  const cameFrom = Route.useSearch()
  const validId = v.is(IdSchema, personId)
  const {
    data: person,
    isPending,
    isError,
  } = useQuery({
    ...personDetailsQuery(personId),
    enabled: validId,
  })

  const notFound = !validId || person === null

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <AppBreadcrumb parent="/people" current={person ? fullName(person) : "Person"} />
      <BackLink cameFrom={cameFrom} />

      {notFound ? (
        <div className="flex flex-col items-start gap-3">
          <h1 className="font-display text-2xl font-bold">Person not found</h1>
          <p className="text-sm text-muted-foreground">
            There is no one here. They may have been removed, or the address may be wrong.
          </p>
        </div>
      ) : isError ? (
        <p role="alert" className="text-sm text-destructive">
          The details could not be loaded.
        </p>
      ) : isPending || !person ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            {/* Keyed, so a chosen file is not carried to the next person. */}
            <PersonPhoto key={person.id} person={person} name={fullName(person)} />
            <h1 className="font-display text-2xl font-bold">{fullName(person)}</h1>
            {!person.isActive && <Badge variant="secondary">Inactive</Badge>}
            {/* Only for people who may change people; the server checks again on every change. */}
            {person.canEdit && (
              <span className="ml-auto">
                <EditPersonButton
                  personId={person.id}
                  name={fullName(person)}
                  cameFrom={cameFrom}
                />
              </span>
            )}
          </div>
          <PersonDetailsView person={person} />
        </>
      )}
    </div>
  )
}
