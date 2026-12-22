import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useCallback } from "react"
import * as v from "valibot"

import { personDetailsQuery } from "../-components/person-details.queries"
import { PersonEditPage } from "../-components/person-edit-page"

const IdSchema = v.pipe(v.string(), v.uuid())

/**
 * Editing a person, a page of its own (client-side navigation from the pencil buttons). Closing it
 * goes back to the person's details. Someone who may not edit is sent back there too.
 */
export const Route = createFileRoute("/people/$personId/edit")({
  // Warm the cache so the page renders with data. A malformed id cannot be a person, so skip it.
  loader: ({ context, params }) =>
    v.is(IdSchema, params.personId)
      ? context.queryClient.query(personDetailsQuery(params.personId))
      : null,
  component: EditPage,
})

function EditPage() {
  const { personId } = Route.useParams()
  const navigate = useNavigate()
  // Stable, because the page's close handling depends on it.
  const onClose = useCallback(
    () => void navigate({ to: "/people/$personId", params: { personId } }),
    [navigate, personId],
  )
  // Keyed by the person: moving to another person's edit page (from the Household tab, say) must
  // start with that person's own forms and tabs, not reuse the previous person's.
  return <PersonEditPage key={personId} personId={personId} onClose={onClose} />
}
