import { definePeoplePermissions, type PeopleAction } from "#/permissions/people-permissions"
import { getSessionUser } from "#/server/session"

export const hasPeoplePermissions = async (action: PeopleAction) => {
  const user = await getSessionUser()
  const peopleAbility = definePeoplePermissions(user)
  return peopleAbility.can(action, "People")
}
