import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { db } from "#/db"
import { permission } from "#/db/schema"
import { getSessionUser } from "./session"

/**
 * All permission rows for the signed-in user. The user comes from the session, never from
 * client input, so one user can't request another's permissions.
 */
export const getMyPermissions = createServerFn({ method: "GET" }).handler(async () => {
  const user = await getSessionUser()
  if (!user) {
    throw new Error("Not signed in")
  }

  const [existing] = await db.select().from(permission).where(eq(permission.userId, user.id))
  if (existing) {
    return existing
  }

  // First access: create a default row. onConflictDoNothing guards against a concurrent insert.
  const [created] = await db
    .insert(permission)
    .values({ userId: user.id })
    .onConflictDoNothing()
    .returning()
  if (created) {
    return created
  }

  // Lost the race: another request inserted the row first, so read theirs.
  const [raced] = await db.select().from(permission).where(eq(permission.userId, user.id))
  return raced
})
