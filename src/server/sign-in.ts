import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders, getRequestIP } from "@tanstack/react-start/server"
import { APIError } from "better-auth/api"
import * as v from "valibot"

import { auth } from "#/lib/auth"
import { blockedFor, clearFailures, recordFailure } from "./rate-limit"

export const SignInSchema = v.object({
  email: v.pipe(
    v.string("Enter your email address"),
    v.trim(),
    v.toLowerCase(),
    v.nonEmpty("Enter your email address"),
    v.email("Enter a valid email address"),
  ),
  password: v.pipe(
    v.string("Enter your password"),
    v.nonEmpty("Enter your password"),
    v.maxLength(128, "Password is too long"),
  ),
})

export type SignInInput = v.InferInput<typeof SignInSchema>

export type SignInResult = { ok: true } | { ok: false; error: string }

// Failed sign-ins allowed per window before further attempts are refused.
const WINDOW_MS = 15 * 60 * 1000
const MAX_FAILURES_PER_EMAIL = 5
const MAX_FAILURES_PER_IP = 20

export const signIn = createServerFn({ method: "POST" })
  .validator(SignInSchema)
  .handler(async ({ data }): Promise<SignInResult> => {
    const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown"
    const emailKey = `signin:email:${data.email}`
    const ipKey = `signin:ip:${ip}`

    // Checked before the password is verified, so a blocked caller learns nothing
    // about whether the credentials were right.
    const wait = Math.max(
      blockedFor(emailKey, MAX_FAILURES_PER_EMAIL),
      blockedFor(ipKey, MAX_FAILURES_PER_IP),
    )
    if (wait > 0) {
      return {
        ok: false,
        error: `Too many sign-in attempts. Try again in ${Math.ceil(wait / 60)} minute(s).`,
      }
    }

    try {
      // The tanstackStartCookies plugin sets the session cookie on the response.
      await auth.api.signInEmail({
        body: { email: data.email, password: data.password },
        headers: getRequestHeaders(),
      })
      clearFailures(emailKey)
      return { ok: true }
    } catch (error) {
      // Better Auth only reaches this check after the password has been verified, so saying so
      // reveals nothing to someone who does not already know the password.
      if (error instanceof APIError && error.body?.code === "EMAIL_NOT_VERIFIED") {
        clearFailures(emailKey)
        return {
          ok: false,
          error: "Verify your email address before signing in. We have sent you a new link.",
        }
      }
      // An inactive account is a ban in Better Auth. It is thrown while the session is created,
      // after the password has been verified, so this too is only shown to someone who knows it.
      if (error instanceof APIError && error.body?.code === "BANNED_USER") {
        clearFailures(emailKey)
        return {
          ok: false,
          error: "Your account is inactive. Contact an administrator to have it reactivated.",
        }
      }
      if (error instanceof APIError) {
        recordFailure(emailKey, WINDOW_MS)
        recordFailure(ipKey, WINDOW_MS)
        // Same message for unknown email and wrong password, so the
        // response never reveals which accounts exist.
        return { ok: false, error: "Invalid email or password" }
      }
      console.error("Sign-in failed unexpectedly", error)
      return { ok: false, error: "Something went wrong. Please try again." }
    }
  })
