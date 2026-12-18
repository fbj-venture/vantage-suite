import { getSessionUser } from "#/server/session"
import { redirect } from "@tanstack/react-router"

export const useIsAdmin = async () => {
  const user = await getSessionUser()

  if (!user || user.role !== "admin") {
    throw redirect({ to: "/dashboard" })
  }

  return user
}
