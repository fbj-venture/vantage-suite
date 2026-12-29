import { useQuery } from "@tanstack/react-query"
import { createFileRoute, redirect } from "@tanstack/react-router"
import * as v from "valibot"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { parseCameFrom } from "#/lib/came-from"
import { getAppUser } from "#/permissions/app-access"
import { canEditPeople, definePeoplePermissions } from "#/permissions/people-permissions"
import { myPermissionsQuery } from "#/server/permissions.queries"

import { BackLink } from "../../-components/back-link"
import { HouseholdPage } from "../../-components/household-page"
import { householdQuery } from "../../-components/household.queries"

const IdSchema = v.pipe(v.string(), v.uuid())

/** Editing a household. Someone who may not edit is sent to the dashboard before anything loads. */
export const Route = createFileRoute("/people/households/$householdId/edit")({
  validateSearch: parseCameFrom,
  beforeLoad: async ({ context }) => {
    const user = await getAppUser(context.queryClient, "people")
    const permissions = await context.queryClient.query(myPermissionsQuery(user.id))
    if (!canEditPeople(definePeoplePermissions(permissions.people))) {
      throw redirect({ to: "/people" })
    }
  },
  loader: ({ context, params }) =>
    v.is(IdSchema, params.householdId)
      ? context.queryClient.query(householdQuery(params.householdId))
      : null,
  component: EditHousehold,
})

function EditHousehold() {
  const { householdId } = Route.useParams()
  const cameFrom = Route.useSearch()
  const validId = v.is(IdSchema, householdId)
  const {
    data: home,
    isPending,
    isError,
  } = useQuery({
    ...householdQuery(householdId),
    enabled: validId,
  })

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <AppBreadcrumb parent="/people" current={home?.name ?? "Household"} />
      <BackLink cameFrom={cameFrom} />
      {!validId || home === null ? (
        <p className="text-sm text-muted-foreground">This household could not be found.</p>
      ) : isError ? (
        <p role="alert" className="text-sm text-destructive">
          The household could not be loaded.
        </p>
      ) : isPending || !home ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        // Keyed, so one household's half-typed name is not carried to another.
        <HouseholdPage key={home.id} home={home} cameFrom={cameFrom} />
      )}
    </div>
  )
}
