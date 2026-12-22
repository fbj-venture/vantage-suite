import { and, desc, eq, notInArray } from "drizzle-orm"

import { db } from "#/db"
import { permission, recentPerson } from "#/db/schema"
import { DEFAULT_RECENT_PEOPLE_LIMIT, parsePreferences } from "#/lib/preferences"

/** The database or a transaction on it: both can run these queries. */
type Executor = Pick<typeof db, "select" | "insert" | "delete">

/** How many people this user keeps: their People preference, or the default. */
export const recentLimitFor = async (userId: string, executor: Executor = db) => {
  const [row] = await executor
    .select({ preferences: permission.preferences })
    .from(permission)
    .where(eq(permission.userId, userId))
  return parsePreferences(row?.preferences).peopleRecentLimit ?? DEFAULT_RECENT_PEOPLE_LIMIT
}

/**
 * Puts a person at the top of a user's recent people. Already in the list: moved to the top
 * instead of added twice. Anything beyond the user's limit is deleted. The person must exist.
 * Pass a transaction as `executor` to make this part of a larger change.
 */
export async function recordRecentPerson(
  { userId, personId, by }: { userId: string; personId: string; by: string },
  executor: Executor = db,
) {
  const now = new Date()
  const limit = await recentLimitFor(userId, executor)

  await executor
    .insert(recentPerson)
    .values({
      userId,
      personId,
      createdAt: now,
      createdBy: by,
      updatedAt: now,
      updatedBy: by,
    })
    .onConflictDoUpdate({
      target: [recentPerson.userId, recentPerson.personId],
      set: { selectedAt: now, updatedAt: now, updatedBy: by },
    })

  const keep = executor
    .select({ personId: recentPerson.personId })
    .from(recentPerson)
    .where(eq(recentPerson.userId, userId))
    .orderBy(desc(recentPerson.selectedAt))
    .limit(limit)
  await executor
    .delete(recentPerson)
    .where(and(eq(recentPerson.userId, userId), notInArray(recentPerson.personId, keep)))
}
