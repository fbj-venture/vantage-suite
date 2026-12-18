import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { APIError } from "better-auth/api"
import * as v from "valibot"

import { auth } from "#/lib/auth"
import { requireAdmin } from "#/server/require-admin"

export type ImpersonateResult = { ok: true } | { ok: false; error: string }

/**
 * Starts an impersonation session as the given user through Better Auth's admin API: the
 * response replaces the admin's session cookie with one for that user (it lasts an hour by
 * default). Better Auth also checks the caller may impersonate, and refuses to impersonate
 * another admin.
 */
export const impersonateUser = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator(v.object({ userId: v.pipe(v.string(), v.minLength(1)) }))
  .handler(async ({ data, context }): Promise<ImpersonateResult> => {
    if (data.userId === context.admin.id) {
      return { ok: false, error: "You cannot impersonate yourself." }
    }

    try {
      await auth.api.impersonateUser({
        body: { userId: data.userId },
        headers: getRequestHeaders(),
      })
      return { ok: true }
    } catch (error) {
      if (error instanceof APIError) {
        return { ok: false, error: error.message || "Impersonation was refused." }
      }
      throw error
    }
  })
