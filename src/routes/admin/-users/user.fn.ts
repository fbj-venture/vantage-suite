import { createServerFn } from "@tanstack/react-start"
import { desc, eq } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { account, permission, session, user, userPerson } from "#/db/schema"
import { requireAdmin } from "#/server/require-admin"

const Input = v.object({ userId: v.pipe(v.string(), v.minLength(1)) })

/**
 * Everything the system holds about one user, for the admin detail page. Admin only (the
 * `requireAdmin` middleware checks before anything else runs, because a server function is a
 * public endpoint).
 *
 * Deliberately NOT returned: password hashes, OAuth tokens and session tokens. Sessions are
 * sent without their token, so the page can show devices but never be used to hijack one.
 *
 * Better Auth keeps no "last login" column. The last sign-in is taken from the newest session
 * row; sessions are deleted when they expire or the user signs out, so it can be missing for a
 * user who has not signed in recently.
 */
export const getUser = createServerFn({ method: "GET" })
  .middleware([requireAdmin])
  .validator(Input)
  .handler(async ({ data }) => {
    const [found] = await db.select().from(user).where(eq(user.id, data.userId))
    if (!found) return null

    const [permissions] = await db
      .select()
      .from(permission)
      .where(eq(permission.userId, data.userId))

    const accounts = await db
      .select({ providerId: account.providerId, createdAt: account.createdAt })
      .from(account)
      .where(eq(account.userId, data.userId))

    const sessions = await db
      .select({
        id: session.id,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        impersonatedBy: session.impersonatedBy,
      })
      .from(session)
      .where(eq(session.userId, data.userId))
      .orderBy(desc(session.createdAt))

    const [link] = await db
      .select({ personId: userPerson.personId })
      .from(userPerson)
      .where(eq(userPerson.userId, data.userId))

    return {
      user: found,
      personId: link?.personId ?? null,
      permissions: {
        people: permissions?.people ?? [],
        serving: permissions?.serving ?? [],
        groups: permissions?.groups ?? [],
        shepherding: permissions?.shepherding ?? [],
        calendar: permissions?.calendar ?? [],
      },
      accounts,
      sessions,
      lastSignIn: sessions[0]?.createdAt ?? null,
    }
  })

export type UserDetail = NonNullable<Awaited<ReturnType<typeof getUser>>>
