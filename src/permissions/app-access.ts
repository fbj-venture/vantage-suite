import * as util from "#/lib/utils"
import { myPermissionsQuery } from "#/server/permissions.queries"
import { getSessionUser } from "#/server/session"
import { Outcome } from "@judgeknot/outcomes"
import { allowedApps, NO_APPS, type AllowedApps } from "./allowed-apps"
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

export type { AllowedApps }

export const getUserApps = async (queryClient: QueryClient): Promise<AllowedApps> => {
  const user = await getSessionUser()
  if (!user) return NO_APPS

  // Get the user's permissions
  const userPermissions = await queryClient.query(myPermissionsQuery(user.id))
  return allowedApps(user.role, userPermissions)
}
