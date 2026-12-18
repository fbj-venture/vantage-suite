import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders, getRequestIP } from "@tanstack/react-start/server"
import { APIError } from "better-auth/api"
import * as v from "valibot"

import { auth } from "#/lib/auth"
import { PasswordSchema } from "#/lib/validators/password"
import { blockedFor, recordFailure } from "./rate-limit"

export const RequestResetSchema = v.object({
  email: v.pipe(
    v.string("Enter your email address"),
    v.trim(),
    v.toLowerCase(),
    v.nonEmpty("Enter your email address"),
    v.email("Enter a valid email address"),
  ),
})

export type RequestResetInput = v.InferInput<typeof RequestResetSchema>

// Reset emails allowed per window. Each request counts, successful or not, so the form can't be
// used to flood someone's inbox or to probe which addresses have accounts.
const WINDOW_MS = 15 * 60 * 1000
const MAX_REQUESTS_PER_EMAIL = 3
const MAX_REQUESTS_PER_IP = 10

/**
 * Emails a link for choosing a new password. This also serves as "set my first password" for an
 * account an admin created with no password.
 *
 * The answer is the same whether or not the address has an account (and even if sending fails,
 * which is only logged), so it can't be used to find out who has one.
 */
export const requestPasswordReset = createServerFn({ method: "POST" })
  .validator(RequestResetSchema)
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; error: string }> => {
    const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown"
    const emailKey = `reset:email:${data.email}`
    const ipKey = `reset:ip:${ip}`

    const wait = Math.max(
      blockedFor(emailKey, MAX_REQUESTS_PER_EMAIL),
      blockedFor(ipKey, MAX_REQUESTS_PER_IP),
    )
    if (wait > 0) {
      return {
        ok: false,
        error: `Too many requests. Try again in ${Math.ceil(wait / 60)} minute(s).`,
      }
    }
    recordFailure(emailKey, WINDOW_MS)
    recordFailure(ipKey, WINDOW_MS)

    try {
      // Better Auth emails a link that lands on /reset-password?token=... (or ?error=...).
      await auth.api.requestPasswordReset({
        body: { email: data.email, redirectTo: "/reset-password" },
        headers: getRequestHeaders(),
      })
    } catch (error) {
      console.error("Could not send password reset email", error)
    }
    return { ok: true }
  })

export const ResetPasswordSchema = v.object({
  token: v.pipe(v.string(), v.minLength(1)),
  password: PasswordSchema,
})

export type ResetPasswordResult = { ok: true } | { ok: false; error: string }

/**
 * Sets the password for the account the reset token belongs to. The token is single use and
 * expires after an hour. Better Auth creates the password for an account that has none, and (see
 * `onPasswordReset` in auth.ts) marks the email verified, because the link proves they read it.
 */
export const resetPassword = createServerFn({ method: "POST" })
  .validator(ResetPasswordSchema)
  .handler(async ({ data }): Promise<ResetPasswordResult> => {
    const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown"
    const ipKey = `reset-token:ip:${ip}`
    const wait = blockedFor(ipKey, 10)
    if (wait > 0) {
      return {
        ok: false,
        error: `Too many attempts. Try again in ${Math.ceil(wait / 60)} minute(s).`,
      }
    }

    try {
      await auth.api.resetPassword({
        body: { token: data.token, newPassword: data.password },
        headers: getRequestHeaders(),
      })
      return { ok: true }
    } catch (error) {
      if (error instanceof APIError) {
        recordFailure(ipKey, WINDOW_MS)
        if (error.body?.code === "INVALID_TOKEN") {
          return {
            ok: false,
            error: "This link is invalid or has expired. Request a new one.",
          }
        }
        return { ok: false, error: error.message || "The password could not be changed." }
      }
      console.error("Password reset failed unexpectedly", error)
      return { ok: false, error: "Something went wrong. Please try again." }
    }
  })
