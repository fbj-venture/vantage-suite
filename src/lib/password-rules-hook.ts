import { APIError, createAuthMiddleware } from "better-auth/api"

import { passwordIssues } from "./validators/password"

/** Better Auth's endpoints that set a password, and the field each takes it in. */
const SETS_PASSWORD: Record<string, "password" | "newPassword"> = {
  "/sign-up/email": "password",
  "/reset-password": "newPassword",
  "/change-password": "newPassword",
  "/admin/create-user": "password",
  "/admin/set-user-password": "newPassword",
}

/**
 * Applies the app's password rules (`PasswordSchema`) inside Better Auth. Its endpoints under
 * /api/auth can be called without going through our forms or server functions, and on their own
 * they check no more than the length.
 */
export const enforcePasswordRules = createAuthMiddleware(async (ctx) => {
  const field = SETS_PASSWORD[ctx.path]
  if (!field) return
  const password: unknown = ctx.body?.[field]
  // An account may be made with no password; its owner chooses one from an emailed link.
  if (password === undefined && ctx.path === "/admin/create-user") return
  const [problem] = passwordIssues(password as string)
  if (problem) throw new APIError("BAD_REQUEST", { message: problem, code: "WEAK_PASSWORD" })
})
