import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { APIError } from "better-auth/api"

import { auth } from "#/lib/auth"

export type StopImpersonatingResult = { ok: true } | { ok: false; error: string }

/**
 * Ends an impersonation and restores the admin's own session cookie. It cannot use
 * `requireAdmin`: while impersonating, the session belongs to the impersonated user, who is
 * usually not an admin. Better Auth itself refuses if the current session is not an
 * impersonation, so this does nothing for anyone else.
 */
export const stopImpersonating = createServerFn({ method: "POST" }).handler(
  async (): Promise<StopImpersonatingResult> => {
    try {
      await auth.api.stopImpersonating({ headers: getRequestHeaders() })
      return { ok: true }
    } catch (error) {
      if (error instanceof APIError) {
        return { ok: false, error: error.message || "Could not stop impersonating." }
      }
      throw error
    }
  },
)
