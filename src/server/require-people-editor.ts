import { createMiddleware } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"

import { db } from "#/db"
import { permission } from "#/db/schema"
import { auth } from "#/lib/auth"
import { canEditPeople, definePeoplePermissions } from "#/permissions/people-permissions"

/**
 * Attach to every People server function that changes people: `.middleware([requirePeopleEditor])`.
 *
 * Proves on the server that the caller is signed in and holds the editor action in People (or
 * `all`), whatever the screen hid or showed. The handler gets the user as `context.person`
 * (`name` is what goes in `updatedBy`) and their People ability as `context.ability`, for the
 * finer checks, such as deleting, which needs `all`.
 */
export const requirePeopleEditor = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const session = await auth.api.getSession({ headers: getRequestHeaders() })
    if (!session) throw new Error("Not signed in")

    const [row] = await db
      .select({ people: permission.people })
      .from(permission)
      .where(eq(permission.userId, session.user.id))
    const ability = definePeoplePermissions(row?.people)
    if (!canEditPeople(ability)) throw new Error("Not authorised")

    const { id, name } = session.user
    return next({ context: { person: { id, name }, ability } })
  },
)
