import { createServerFn } from "@tanstack/react-start"
import { asc, eq } from "drizzle-orm"

import { db } from "#/db"
import { permission, user, userPerson } from "#/db/schema"
import { requireAdmin } from "#/server/require-admin"

/**
 * Every system user, for the admin users table. Admin only: the
 * `requireAdmin` middleware checks first, because a server function is a public endpoint,
 * whatever the route guard does.
 * Sessions, accounts and password hashes are never selected.
 *
 * `apps` lists the applications each user can open. A user has access to an app when their
 * user_permissions array for it has at least one value; a user with no row there has none.
 * Admin comes from the role, matching the dashboard. `permissions` holds the levels themselves
 * (empty for no access), so the table can open the permissions dialog without another fetch.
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
        people: permission.people,
        serving: permission.serving,
        groups: permission.groups,
        shepherding: permission.shepherding,
        calendar: permission.calendar,
        personId: userPerson.personId,
      })
      .from(user)
      .leftJoin(permission, eq(permission.userId, user.id))
      .leftJoin(userPerson, eq(userPerson.userId, user.id))
      .orderBy(asc(user.name))

    return rows.map(({ people, serving, groups, shepherding, calendar, ...rest }) => {
      // No permission row, or a NULL array, means no access: an empty list.
      const permissions = {
        people: people ?? [],
        serving: serving ?? [],
        groups: groups ?? [],
        shepherding: shepherding ?? [],
        calendar: calendar ?? [],
      }
      const apps: string[] = []
      if (rest.role === "admin") apps.push("Admin")
      if (permissions.people.length > 0) apps.push("People")
      if (permissions.serving.length > 0) apps.push("Serving")
      if (permissions.groups.length > 0) apps.push("Groups")
      if (permissions.shepherding.length > 0) apps.push("Shepherding")
      if (permissions.calendar.length > 0) apps.push("Calendar")
      return { ...rest, apps, permissions }
    })
  })

export type AdminUser = Awaited<ReturnType<typeof listUsers>>[number]
