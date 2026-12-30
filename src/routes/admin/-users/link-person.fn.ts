import { createServerFn } from "@tanstack/react-start"
import { eq, sql } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { person, user, userPerson } from "#/db/schema"
import { linkRefusal } from "#/lib/account-link"
import { requireAdmin } from "#/server/require-admin"

export type LinkPersonResult = { ok: true } | { ok: false; error: string }

/** Links an existing account to a person who has none. It never replaces a link. */
export const linkPerson = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator(
    v.object({
      userId: v.pipe(v.string(), v.minLength(1)),
      personId: v.pipe(v.string(), v.uuid()),
    }),
  )
  .handler(async ({ data, context }): Promise<LinkPersonResult> => {
    const { userId, personId } = data

    const [account] = await db.select({ id: user.id }).from(user).where(eq(user.id, userId))
    if (!account) return { ok: false, error: "That user no longer exists." }

    // The picker only offers these, but this is a public endpoint and things change.
    const [chosen] = await db
      .select({
        isActive: person.isActive,
        isAttendee: person.isAttendee,
        isChild: person.isChild,
        linkedUserId: userPerson.userId,
        emailUserId: user.id,
      })
      .from(person)
      .leftJoin(userPerson, eq(userPerson.personId, person.id))
      .leftJoin(user, eq(user.email, sql`lower(${person.email})`))
      .where(eq(person.id, personId))
    if (!chosen) return { ok: false, error: "That person no longer exists." }
    const refusal = linkRefusal(chosen, userId)
    if (refusal) return { ok: false, error: refusal }

    // Both columns are unique, so nothing is inserted if either was linked in the meantime.
    const added = await db
      .insert(userPerson)
      .values({ userId, personId, createdBy: context.admin.name })
      .onConflictDoNothing()
      .returning({ userId: userPerson.userId })
    if (added.length === 0) {
      return { ok: false, error: "This user or that person has just been linked. Reload the page." }
    }
    return { ok: true }
  })
