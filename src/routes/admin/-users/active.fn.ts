import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { APIError } from "better-auth/api"

import { auth } from "#/lib/auth"
import { requireAdmin } from "#/server/require-admin"
import { SetActiveSchema } from "./schemas/active"

export type SetActiveResult = { ok: true } | { ok: false; error: string }

/**
 * Sets whether a user is active. Under the hood this is Better Auth's ban mechanism:
 *
 * - Inactive: `banUser` with the reason and no expiry, so it is permanent until someone
 *   reactivates the user. Better Auth also deletes all of their sessions, so it takes effect at
 *   once and not only at their next sign-in.
 * - Active: `unbanUser`, which clears the flag, the reason and any expiry.
 *
 * An admin cannot make themselves inactive.
 */
export const setUserActive = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator(SetActiveSchema)
  .handler(async ({ data, context }): Promise<SetActiveResult> => {
    const headers = getRequestHeaders()
    try {
      if (data.active) {
        await auth.api.unbanUser({ body: { userId: data.userId }, headers })
      } else {
        if (data.userId === context.admin.id) {
          return { ok: false, error: "You cannot make yourself inactive." }
        }
        await auth.api.banUser({
          body: { userId: data.userId, banReason: data.reason },
          headers,
        })
      }
      return { ok: true }
    } catch (error) {
      if (error instanceof APIError) {
        return { ok: false, error: error.message || "The change was refused." }
      }
      throw error
    }
  })
