import { createMiddleware } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"

import { db } from "#/db"
import { permission } from "#/db/schema"
import { auth } from "#/lib/auth"
import { actorName } from "./actor-name"
import { canViewPeople, definePeoplePermissions } from "#/permissions/people-permissions"

/**
 * Attach to every People server function that reads people: `.middleware([requirePeopleViewer])`.
 *
 * A server function is a public endpoint whatever the route guard does, so each one must prove the
 * caller is signed in and holds the viewer action in People (checked with the same CASL ability
 * the route guard uses). Runs before the function's input validation and handler. The user and
 * their levels are read on the server, never from anything the client sends.
 *
 * The handler gets the user as `context.person`, and their People ability as `context.ability`
 * (to decide what more they may see, such as medical notes).
 */
export const requirePeopleViewer = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const session = await auth.api.getSession({ headers: getRequestHeaders() })
    if (!session) throw new Error("Not signed in")

    const [row] = await db
      .select({ people: permission.people })
      .from(permission)
      .where(eq(permission.userId, session.user.id))
    const ability = definePeoplePermissions(row?.people)
    if (!canViewPeople(ability)) {
      throw new Error("Not authorised")
    }

    const { id } = session.user
    // Includes the admin's name while impersonating, so a change is never blamed on the user alone.
    const name = await actorName(session)
    return next({ context: { person: { id, name }, ability } })
  },
)
