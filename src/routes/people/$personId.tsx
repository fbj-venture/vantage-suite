import { useQuery } from "@tanstack/react-query"
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import { UserIcon } from "lucide-react"
import { useEffect } from "react"
import * as v from "valibot"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import { fullName } from "#/lib/person-format"
import { personDetailsQuery } from "./-components/person-details.queries"
import { PersonDetailsView } from "./-components/person-details-view"
import { PersonEditDialog } from "./-components/person-edit-dialog"

const IdSchema = v.pipe(v.string(), v.uuid())

export const Route = createFileRoute("/people/$personId")({
  // `?edit=true` opens the edit dialog, so the pencil buttons elsewhere can link straight to it.
  validateSearch: v.object({ edit: v.optional(v.boolean()) }),
  // Warm the cache so the page renders with data. A malformed id cannot be a person, so skip it.
  loader: ({ context, params }) =>
    v.is(IdSchema, params.personId)
      ? context.queryClient.query(personDetailsQuery(params.personId))
      : null,
  component: PersonPage,
})

function PersonPage() {
  const { personId } = Route.useParams()
  const { edit } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const validId = v.is(IdSchema, personId)
  const {
    data: person,
    isPending,
    isError,
  } = useQuery({
    ...personDetailsQuery(personId),
    enabled: validId,
  })

  // Someone who may not edit has no use for `?edit=true` (typed by hand, or an old link): drop it.
  useEffect(() => {
    if (edit && person && !person.canEdit) void navigate({ search: {}, replace: true })
  }, [edit, person, navigate])

  const notFound = !validId || person === null

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <AppBreadcrumb
        parent={{ label: "People Dashboard", to: "/people" }}
        current={person ? fullName(person) : "Person"}
      />

      {notFound ? (
        <div className="flex flex-col items-start gap-3">
          <h1 className="font-display text-2xl font-bold">Person not found</h1>
          <p className="text-sm text-muted-foreground">
            There is no one here. They may have been removed, or the address may be wrong.
          </p>
          <Link to="/people">Back to the People dashboard</Link>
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
            <h1 className="flex items-center gap-2 font-display text-2xl font-bold">
              <UserIcon className="size-6 shrink-0" />
              {fullName(person)}
            </h1>
            {!person.isActive && <Badge variant="secondary">Inactive</Badge>}
            {/* Only for people who may change people; the server checks again on every change. */}
            {person.canEdit && (
              <Button variant="outline" size="sm" className="ml-auto" asChild>
                <Link to="." search={{ edit: true }} replace>
                  Edit
                </Link>
              </Button>
            )}
          </div>
          <PersonDetailsView person={person} />
          {person.canEdit && (
            <PersonEditDialog
              personId={person.id}
              open={edit === true}
              onOpenChange={(open) =>
                void navigate({ search: open ? { edit: true } : {}, replace: true })
              }
            />
          )}
        </>
      )}
    </div>
  )
}
