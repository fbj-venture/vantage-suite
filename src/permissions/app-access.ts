import * as util from "#/lib/utils"
import { myPermissionsQuery } from "#/server/permissions.queries"
import { getSessionUser } from "#/server/session"
import { Outcome } from "@judgeknot/outcomes"
import { canOpenApp, type SectionApp } from "./can-open-app"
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

export type { AllowedApps, SectionApp }

export const getUserApps = async (queryClient: QueryClient): Promise<AllowedApps> => {
  const user = await getSessionUser()
  if (!user) return NO_APPS

  // Get the user's permissions
  const userPermissions = await queryClient.query(myPermissionsQuery(user.id))
  return allowedApps(user.role, userPermissions)
}

/**
 * Route guard for an app's section: returns the signed-in user, or redirects. Anyone not signed in
 * goes to the sign-in page; anyone signed in without a level in the app goes to the dashboard.
 * Loads the user's permissions into the query cache, so the header never waits on them.
 */
export const getAppUser = async (queryClient: QueryClient, app: SectionApp) => {
  const user = await getSessionUser()
  if (!user) throw redirect({ to: "/" })

  const userPermissions = await queryClient.query(myPermissionsQuery(user.id))
  if (!canOpenApp(app, userPermissions)) {
    throw redirect({ to: "/dashboard" })
  }

  return user
}
