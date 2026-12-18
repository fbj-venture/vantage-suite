import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { user } from "#/db/schema"
import { requireAdmin } from "#/server/require-admin"
import { emailPasswordLink } from "#/server/password-link"

export type SendPasswordLinkResult = { ok: true; email: string } | { ok: false; error: string }

/**
 * Emails a user a link to choose a password: "resend the invitation" for someone who never set
 * one, or a reset for someone who forgot. The address comes from the database, never from the
 * request, so this cannot be used to email anyone who is not a user.
 */
export const sendPasswordLink = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator(v.object({ userId: v.pipe(v.string(), v.minLength(1)) }))
  .handler(async ({ data }): Promise<SendPasswordLinkResult> => {
    const [target] = await db
      .select({ email: user.email })
      .from(user)
      .where(eq(user.id, data.userId))
    if (!target) return { ok: false, error: "That user no longer exists." }

    const result = await emailPasswordLink(target.email, getRequestHeaders())
    return result.ok ? { ok: true, email: target.email } : result
  })
