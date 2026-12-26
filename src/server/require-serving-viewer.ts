import { createMiddleware } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"

import { db } from "#/db"
import { permission } from "#/db/schema"
import { auth } from "#/lib/auth"
import { defineServingPermissions } from "#/permissions/serving-permissions"

/**
 * Attach to every Serving server function that reads: `.middleware([requireServingViewer])`. A
 * server function is a public endpoint whatever the route guard does, so the caller's session and
 * levels are checked here, on the server.
 */
export const requireServingViewer = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const session = await auth.api.getSession({ headers: getRequestHeaders() })
    if (!session) throw new Error("Not signed in")

    const [row] = await db
      .select({ serving: permission.serving })
      .from(permission)
      .where(eq(permission.userId, session.user.id))
    const ability = defineServingPermissions(row?.serving)
    if (!ability.can("viewer", "Serving")) {
      throw new Error("Not authorised")
    }
    return next({ context: { ability } })
  },
)
