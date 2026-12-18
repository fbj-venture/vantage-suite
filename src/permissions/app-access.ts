import * as util from "#/lib/utils"
import { myPermissionsQuery } from "#/server/permissions.queries"
import { getSessionUser } from "#/server/session"
import { Outcome } from "@judgeknot/outcomes"
import type { QueryClient } from "@tanstack/react-query"

export type User = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>

const SignedIn = Outcome<User>().failure("NotSignedIn")().build()

export const isUserSignedIn = async () => {
  const user = await getSessionUser()
  if (util.isNullOrUndefined(user)) return SignedIn.NotSignedIn()
  return SignedIn.Success(user)
}

export type AllowedApps = {
  readonly none: boolean
  readonly admin: boolean
  readonly people: boolean
}

export const getUserApps = async (queryClient: QueryClient): Promise<AllowedApps> => {
  const user = await getSessionUser()
  if (!user) {
    return {
      admin: false,
      people: false,
      none: true,
    } as const
  }

  // Get the user's permissions
  const userPermissions = await queryClient.query(myPermissionsQuery(user.id))
  console.log(userPermissions)

  const isAdmin = user.role === "admin"
  const hasPeopleAccess = !(
    util.isNullOrUndefined(userPermissions.people) || userPermissions.people.length === 0
  )
  const isNone = !isAdmin

  return {
    admin: isAdmin,
    people: hasPeopleAccess,
    none: isNone,
  } as const
}
