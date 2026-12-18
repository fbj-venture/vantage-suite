import { createMiddleware } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"

import { auth } from "#/lib/auth"

/**
 * Attach to every admin server function: `.middleware([requireAdmin])`.
 *
 * A server function is a public endpoint whatever the route guard does, so each admin function
 * must prove the caller is a signed-in admin itself. Middleware runs BEFORE the function's input
 * validation and handler, so a caller who is not an admin learns nothing about the input rules
 * and no admin code runs for them. The role is read from the session on the server, never from
 * anything the client sends.
 *
 * The handler gets the admin as `context.admin`.
 */
export const requireAdmin = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const session = await auth.api.getSession({ headers: getRequestHeaders() })
  if (!session) throw new Error("Not signed in")
  if (session.user.role !== "admin") throw new Error("Not authorised")

  const { id, name, email } = session.user
  return next({ context: { admin: { id, name, email } } })
})
