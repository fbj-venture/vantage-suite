import { useSuspenseQuery } from "@tanstack/react-query"

import { myPermissionsQuery } from "#/server/permissions.queries"
import { canEditPeople, definePeoplePermissions } from "./people-permissions"

/**
 * The signed-in user's People ability, built from the levels already loaded with their
 * permissions (cached, so this costs no request). Use it to decide what to offer on screen; the
 * server checks again on every call, so hiding a button is a courtesy, never the protection.
 */
export function usePeopleAbility(userId: string) {
  const { data } = useSuspenseQuery(myPermissionsQuery(userId))
  return definePeoplePermissions(data.people)
}

/** Whether to offer editing people: the user holds the editor action in People (or `all`). */
export function useCanEditPeople(userId: string) {
  return canEditPeople(usePeopleAbility(userId))
}
