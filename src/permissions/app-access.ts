import * as util from "#/lib/utils"
import { myPermissionsQuery } from "#/server/permissions.queries"
import { getSessionUser } from "#/server/session"
import { Outcome } from "@judgeknot/outcomes"
import type { QueryClient } from "@tanstack/react-query"
import { redirect } from "@tanstack/react-router"

export type User = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>

const SignedIn = Outcome<User>().failure("NotSignedIn")().build()

export const isUserSignedIn = async () => {
  const user = await getSessionUser()
  if (util.isNullOrUndefined(user)) return SignedIn.NotSignedIn()
  return SignedIn.Success(user)
}

/**
 * Route guard for the admin section: returns the signed-in admin, or redirects anyone else
 * (not signed in, or not an admin) to the dashboard.
 */
export const getAdminUser = async () => {
  const user = await getSessionUser()

  if (!user || user.role !== "admin") {
    throw redirect({ to: "/dashboard" })
  }

  return user
}

export type AllowedApps = {
  readonly none: boolean
  readonly admin: boolean
  readonly people: boolean
  readonly serving: boolean
  readonly groups: boolean
  readonly shepherding: boolean
  readonly calendar: boolean
}

export const getUserApps = async (queryClient: QueryClient): Promise<AllowedApps> => {
  const user = await getSessionUser()
  if (!user) {
    return {
      admin: false,
      people: false,
      serving: false,
      groups: false,
      shepherding: false,
      calendar: false,
      none: true,
    } as const
  }

  // Get the user's permissions
  const userPermissions = await queryClient.query(myPermissionsQuery(user.id))

  const isAdmin = user.role === "admin"
  // An app is available when its permissions array holds at least one value.
  const hasAccess = (levels: readonly unknown[] | null | undefined) =>
    !util.isNullOrUndefined(levels) && levels.length > 0
  const hasPeopleAccess = hasAccess(userPermissions.people)
  const hasServingAccess = hasAccess(userPermissions.serving)
  const hasGroupsAccess = hasAccess(userPermissions.groups)
  const hasShepherdingAccess = hasAccess(userPermissions.shepherding)
  const hasCalendarAccess = hasAccess(userPermissions.calendar)
  // No access to anything: not an admin and no app permissions.
  const isNone =
    !isAdmin &&
    !hasPeopleAccess &&
    !hasServingAccess &&
    !hasGroupsAccess &&
    !hasShepherdingAccess &&
    !hasCalendarAccess

  return {
    admin: isAdmin,
    people: hasPeopleAccess,
    serving: hasServingAccess,
    groups: hasGroupsAccess,
    shepherding: hasShepherdingAccess,
    calendar: hasCalendarAccess,
    none: isNone,
  } as const
}
