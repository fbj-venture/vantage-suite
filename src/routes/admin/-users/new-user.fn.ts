import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { APIError } from "better-auth/api"

import { auth } from "#/lib/auth"
import { requireAdmin } from "#/server/require-admin"
import { emailPasswordLink } from "#/server/password-link"
import { NewUserSchema } from "./schemas/new-user"

export type CreateUserResult =
  | { ok: true; userId: string; warning?: string }
  | { ok: false; error: string }

/**
 * Creates an account through Better Auth's admin API, which hashes the password, rejects an
 * email already in use and checks the caller may create users and set roles.
 */
export const createUserAccount = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator(NewUserSchema)
  .handler(async ({ data }): Promise<CreateUserResult> => {
    const headers = getRequestHeaders()
    const verified = data.emailVerification === "verified"

    let userId: string
    try {
      const created = await auth.api.createUser({
        body: {
          name: data.name,
          email: data.email,
          // Only set when the admin is vouching for the email; otherwise the account has no
          // password yet.
          password: verified ? data.password : undefined,
          role: data.role,
          data: { emailVerified: verified },
        },
        headers,
      })
      userId = created.user.id
    } catch (error) {
      if (error instanceof APIError) {
        return { ok: false, error: error.message || "The account could not be created." }
      }
      throw error
    }

    if (!verified) {
      // The reset link doubles as the invitation: it lets them choose a password, and using it
      // also marks the email verified (see onPasswordReset in lib/auth.ts).
      const sent = await emailPasswordLink(data.email, headers)
      if (!sent.ok) {
        // The account exists; only the email failed. Say so, so the admin is not left guessing.
        return {
          ok: true,
          userId,
          warning: `The account was created, but the invitation email could not be sent (${sent.error}). Send it again from the "..." menu on the Users list, or they can use "Forgot your password?".`,
        }
      }
    }
    return { ok: true, userId }
  })
