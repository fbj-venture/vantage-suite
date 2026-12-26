import { createMiddleware } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"

import { db } from "#/db"
import { permission } from "#/db/schema"
import { auth } from "#/lib/auth"
import { canManageSeries, defineServingPermissions } from "#/permissions/serving-permissions"
import { actorName } from "./actor-name"

/**
 * Attach to Serving server functions that need `all`. The handler gets `context.name`, for
 * `updatedBy`.
 */
export const requireServingManager = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const session = await auth.api.getSession({ headers: getRequestHeaders() })
    if (!session) throw new Error("Not signed in")

    const [row] = await db
      .select({ serving: permission.serving })
      .from(permission)
      .where(eq(permission.userId, session.user.id))
    if (!canManageSeries(defineServingPermissions(row?.serving))) {
      throw new Error("Not authorised")
    }
    return next({ context: { name: await actorName(session) } })
  },
)
