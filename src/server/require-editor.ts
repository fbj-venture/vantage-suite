import { createMiddleware } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"

import { db } from "#/db"
import { permission } from "#/db/schema"
import { auth } from "#/lib/auth"
import {
  canEditServices,
  canSchedule,
  defineServingPermissions,
} from "#/permissions/serving-permissions"
import { actorName } from "./actor-name"

/**
 * Attach to server functions that change a service or what goes in it. They need `viewer` and
 * `editor` or `scheduler`, or `all`. The handler gets `context.name`, for `updatedBy`, and
 * `context.maySchedule`, which changing a past service needs.
 */
export const requireEditor = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const session = await auth.api.getSession({ headers: getRequestHeaders() })
  if (!session) throw new Error("Not signed in")

  const [row] = await db
    .select({ serving: permission.serving })
    .from(permission)
    .where(eq(permission.userId, session.user.id))
  const ability = defineServingPermissions(row?.serving)
  if (!ability.can("viewer", "Serving") || !canEditServices(ability)) {
    throw new Error("Not authorised")
  }
  return next({
    context: { name: await actorName(session), maySchedule: canSchedule(ability) },
  })
})
