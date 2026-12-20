import { definePeoplePermissions, type PeopleAction } from "#/permissions/people-permissions"
import { getMyPermissions } from "#/server/permissions"
import { getSessionUser } from "#/server/session"

/** Whether the signed-in user may perform `action` in the People app. False when signed out. */
export const hasPeoplePermissions = async (action: PeopleAction) => {
  const user = await getSessionUser()
  if (!user) return false

  const permissions = await getMyPermissions()
  return definePeoplePermissions(permissions.people).can(action, "People")
}
