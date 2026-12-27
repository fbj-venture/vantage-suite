import type { QueryClient } from "@tanstack/react-query"
import type { useRouter } from "@tanstack/react-router"

import { getSessionUser } from "#/server/session"
import { impersonateUser, type ImpersonateResult } from "./impersonate.fn"

/**
 * Impersonate a user and tidy up the client afterwards:
 *
 * 1. Better Auth swaps the session cookie for one belonging to the target user.
 * 2. The permissions cached for the previous user are flushed, so nothing computed for the admin
 *    can be read while signed in as someone else. (They are keyed by user id, so they would not
 *    clash, but they should not linger.)
 * 3. If the person we are now signed in as is not an admin, leave the admin screens for the
 *    dashboard, then drop the cached admin data (users list, user records) too.
 * 4. Reload the route data, so everything, the banner included, is read for the new session.
 */
export async function startImpersonation({
  userId,
  queryClient,
  router,
}: {
  userId: string
  queryClient: QueryClient
  router: ReturnType<typeof useRouter>
}): Promise<ImpersonateResult> {
  const result = await impersonateUser({ data: { userId } })
  if (!result.ok) return result

  queryClient.removeQueries({ queryKey: ["permissions"] })

  const nowSignedInAs = await getSessionUser()
  if (nowSignedInAs?.role !== "admin") {
    // Navigate first: the admin queries are still mounted on this page, and removing them
    // while mounted would make them refetch and fail for a non-admin.
    await router.navigate({ to: "/dashboard" })
    queryClient.removeQueries({ queryKey: ["admin"] })
  }
  // Navigating does not rerun the root loader, which is what shows the impersonation banner.
  await router.invalidate()
  return result
}
