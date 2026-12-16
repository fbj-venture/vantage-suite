import { isNullOrUndefined } from "#/lib/utils"
import { getSessionUser } from "#/server/session"
import { Outcome } from "@judgeknot/outcomes"

export type User = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>

const SignedIn = Outcome<User>().failure("NotSignedIn")().build()

export const useUserSignedIn = async () => {
  const user = await getSessionUser()
  if (isNullOrUndefined(user)) return SignedIn.NotSignedIn()
  return SignedIn.Success(user)
}
