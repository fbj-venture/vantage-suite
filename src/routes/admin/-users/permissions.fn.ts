import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { db } from "#/db"
import { permission, user } from "#/db/schema"
import { requireAdmin } from "#/server/require-admin"
import { ALL_LEVEL, PERMISSION_APPS, SetPermissionsSchema } from "./schemas/permissions"

export type SetPermissionsResult = { ok: true } | { ok: false; error: string }

/**
 * Sets the levels a user holds in each app.
 *
 * Who may grant what: any admin may grant any level to a non-admin user. Admins already have
 * full access everywhere, so their permission rows are never edited (which also means nobody
 * can change their own access). Checked here on the server, whatever the screen offers.
 *
 * "No access" to an app is stored as null, not an empty list. Levels are de-duplicated, and
 * each one has already been checked against that app's database enum by the validator.
 */
export const setUserPermissions = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator(SetPermissionsSchema)
  .handler(async ({ data }): Promise<SetPermissionsResult> => {
    const [target] = await db.select({ role: user.role }).from(user).where(eq(user.id, data.userId))
    if (!target) return { ok: false, error: "That user no longer exists." }
    if (target.role === "admin") {
      return { ok: false, error: "Admins have full access, so their permissions are not edited." }
    }

    // Built from the app list so a new app or level needs no change here.
    const levels = Object.fromEntries(
      PERMISSION_APPS.map(({ key }) => {
        const unique = [...new Set(data[key])]
        // "all" includes every level, so it is stored with all of them ticked.
        if (unique.includes(ALL_LEVEL))
          return [key, [...PERMISSION_APPS.find((a) => a.key === key)!.levels]]
        return [key, unique.length > 0 ? unique : null]
      }),
    ) as Record<(typeof PERMISSION_APPS)[number]["key"], never[] | null>

    await db
      .insert(permission)
      .values({ userId: data.userId, ...levels })
      .onConflictDoUpdate({ target: permission.userId, set: levels })
    return { ok: true }
  })
