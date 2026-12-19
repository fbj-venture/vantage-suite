import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { APIError } from "better-auth/api"
import * as v from "valibot"

import { auth } from "#/lib/auth"
import { requireAdmin } from "#/server/require-admin"

export type DeleteUserResult = { ok: true } | { ok: false; error: string }

/**
 * Permanently deletes a user through Better Auth's admin API. Their sessions, sign-in methods
 * and permissions go with them (those tables cascade on the user). It cannot be undone, and an
 * admin cannot delete themselves, so there is always someone left who can manage accounts.
 */
export const deleteUser = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator(v.object({ userId: v.pipe(v.string(), v.minLength(1)) }))
  .handler(async ({ data, context }): Promise<DeleteUserResult> => {
    if (data.userId === context.admin.id) {
      return { ok: false, error: "You cannot delete your own account." }
    }

    try {
      await auth.api.removeUser({ body: { userId: data.userId }, headers: getRequestHeaders() })
      return { ok: true }
    } catch (error) {
      if (error instanceof APIError) {
        return { ok: false, error: error.message || "The delete was refused." }
      }
      throw error
    }
  })
