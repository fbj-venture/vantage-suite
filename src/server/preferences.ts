import { createServerFn } from "@tanstack/react-start"
import { sql } from "drizzle-orm"

import { db } from "#/db"
import { permission } from "#/db/schema"
import { parsePreferences, PreferencesPatchSchema, type UserPreferences } from "#/lib/preferences"
import { getSessionUser } from "./session"

/**
 * Changes the signed-in user's preferences and returns all of them as they are now.
 *
 * The user comes from the session, never from client input, so nobody can change another user's
 * preferences. Only the fields in the patch are touched: the change is merged into the stored
 * value in SQL (`||`), not read, edited and written back, so two tabs changing different
 * preferences cannot overwrite each other. A field sent as null is removed, which returns it to
 * its default. The row is created if the user has none yet.
 */
export const updateMyPreferences = createServerFn({ method: "POST" })
  .validator(PreferencesPatchSchema)
  .handler(async ({ data }): Promise<UserPreferences> => {
    const user = await getSessionUser()
    if (!user) throw new Error("Not signed in")

    // JSON.stringify leaves out fields that were not sent, so only the changed ones are merged.
    const patch = JSON.stringify(data)
    // A new row has nothing to merge with, so it starts from the patch minus the cleared fields.
    const initial = parsePreferences(JSON.parse(patch))

    const [row] = await db
      .insert(permission)
      .values({ userId: user.id, preferences: initial })
      .onConflictDoUpdate({
        target: permission.userId,
        set: {
          preferences: sql`jsonb_strip_nulls(${permission.preferences} || ${patch}::jsonb)`,
        },
      })
      .returning({ preferences: permission.preferences })

    return parsePreferences(row?.preferences)
  })
