import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { APIError } from "better-auth/api"
import { eq } from "drizzle-orm"

import { db } from "#/db"
import { user } from "#/db/schema"
import { auth } from "#/lib/auth"
import { requireAdmin } from "#/server/require-admin"
import { emailVerificationLink } from "#/server/verification-link"
import { UpdateProfileSchema } from "./schemas/profile"

export type UpdateProfileResult = { ok: true; warning?: string } | { ok: false; error: string }

/**
 * Updates a user's name, email and role through Better Auth's admin API, which also checks the
 * caller's permission, rejects an email already in use and validates the role.
 *
 * - Only fields that actually changed are sent.
 * - Changing the email also marks it unverified (Better Auth does not do that itself), signs the
 *   user out everywhere and emails a verification link to the new address.
 * - An admin cannot change their own role, so the last admin cannot lock themselves out.
 */
export const updateUserProfile = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator(UpdateProfileSchema)
  .handler(async ({ data, context }): Promise<UpdateProfileResult> => {
    const [existing] = await db
      .select({ name: user.name, email: user.email, role: user.role })
      .from(user)
      .where(eq(user.id, data.userId))
    if (!existing) return { ok: false, error: "That user no longer exists." }

    const changes: { name?: string; email?: string; role?: string; emailVerified?: boolean } = {}
    if (data.name !== existing.name) changes.name = data.name
    if (data.email !== existing.email.toLowerCase()) {
      changes.email = data.email
      changes.emailVerified = false
    }
    if (data.role !== (existing.role ?? "user")) {
      if (data.userId === context.admin.id) {
        return { ok: false, error: "You cannot change your own role." }
      }
      changes.role = data.role
    }

    if (Object.keys(changes).length === 0) return { ok: true }

    try {
      await auth.api.adminUpdateUser({
        body: { userId: data.userId, data: changes },
        headers: getRequestHeaders(),
      })
    } catch (error) {
      if (error instanceof APIError) {
        return { ok: false, error: error.message || "The update was refused." }
      }
      throw error
    }
    if (!changes.email) return { ok: true }

    // The old address no longer proves who is signed in, so sign them out everywhere, then send
    // the verification link to the new one. Revoking comes first: it matters more than the email.
    const headers = getRequestHeaders()
    try {
      await auth.api.revokeUserSessions({ body: { userId: data.userId }, headers })
    } catch (error) {
      console.error("Could not revoke sessions after an email change", error)
      return {
        ok: true,
        warning:
          "The email was changed, but their existing sessions could not be signed out. Ban and unban them, or try again.",
      }
    }
    const sent = await emailVerificationLink(changes.email)
    if (!sent.ok) {
      return {
        ok: true,
        warning: `The email was changed, but the verification email could not be sent (${sent.error}). They can request another by trying to sign in.`,
      }
    }
    return { ok: true }
  })
