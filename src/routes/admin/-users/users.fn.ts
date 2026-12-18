import { createServerFn } from "@tanstack/react-start"
import { asc, eq, sql, type AnyColumn } from "drizzle-orm"

import { db } from "#/db"
import { permission, user } from "#/db/schema"
import { requireAdmin } from "#/server/require-admin"

/** True when the array column holds at least one value. NULL (no row, or NULL array) is false. */
const hasAny = (column: AnyColumn) => sql<boolean>`coalesce(cardinality(${column}) > 0, false)`

/**
 * Every system user, for the admin users table. Admin only: the
 * `requireAdmin` middleware checks first, because a server function is a public endpoint,
 * whatever the route guard does.
 * Sessions, accounts and password hashes are never selected.
 *
 * `apps` lists the applications each user can open. A user has access to an app when their
 * user_permissions array for it has at least one value; a user with no row there has none.
 * Admin comes from the role, matching the dashboard.
 */
export const listUsers = createServerFn({ method: "GET" })
  .middleware([requireAdmin])
  .handler(async () => {
    const rows = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        role: user.role,
        banned: user.banned,
        banReason: user.banReason,
        banExpires: user.banExpires,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        people: hasAny(permission.people).as("has_people"),
        serving: hasAny(permission.serving).as("has_serving"),
        groups: hasAny(permission.groups).as("has_groups"),
        shepherding: hasAny(permission.shepherding).as("has_shepherding"),
        calendar: hasAny(permission.calendar).as("has_calendar"),
      })
      .from(user)
      .leftJoin(permission, eq(permission.userId, user.id))
      .orderBy(asc(user.name))

    return rows.map(({ people, serving, groups, shepherding, calendar, ...rest }) => {
      const apps: string[] = []
      if (rest.role === "admin") apps.push("Admin")
      if (people) apps.push("People")
      if (serving) apps.push("Serving")
      if (groups) apps.push("Groups")
      if (shepherding) apps.push("Shepherding")
      if (calendar) apps.push("Calendar")
      return { ...rest, apps }
    })
  })

export type AdminUser = Awaited<ReturnType<typeof listUsers>>[number]
