import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { APIError } from "better-auth/api"
import { eq } from "drizzle-orm"

import { db } from "#/db"
import { user } from "#/db/schema"
import { auth } from "#/lib/auth"
import { requireAdmin } from "#/server/require-admin"
import { UpdateProfileSchema } from "./schemas/profile"

export type UpdateProfileResult = { ok: true } | { ok: false; error: string }

/**
 * Updates a user's name, email and role through Better Auth's admin API, which also checks the
 * caller's permission, rejects an email already in use and validates the role.
 *
 * - Only fields that actually changed are sent.
 * - Changing the email also marks it unverified (Better Auth does not do that itself).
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
    return { ok: true }
  })
