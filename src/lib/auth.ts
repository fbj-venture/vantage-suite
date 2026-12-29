import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { eq } from "drizzle-orm"
import { admin } from "better-auth/plugins"
import { tanstackStartCookies } from "better-auth/tanstack-start"
import { ENV } from "varlock/env"

import { user as userTable } from "#/db/schema"
import { enforcePasswordRules } from "#/lib/password-rules-hook"
import { sendPasswordResetLink, sendVerificationLink } from "#/server/mailer"
import { db } from "../db/index.ts"

/**
 * Whoever asks for a verification link (an admin changing an email, a sign-in attempt) the
 * person who clicks it always ends up on the dashboard, which shows a "verified" toast. Better
 * Auth adds `&error=<CODE>` to this address if the link is bad or has expired.
 */
function afterVerifyUrl(url: string) {
  const link = new URL(url)
  link.searchParams.set("callbackURL", "/dashboard?emailVerified=1")
  return link.toString()
}

export const auth = betterAuth({
  baseURL: ENV.BETTER_AUTH_URL,
  secret: ENV.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg" }),
  // Names are recorded on People records, so nobody may rename themselves. Admins change names
  // through the admin API.
  disabledPaths: ["/update-user"],
  emailAndPassword: {
    enabled: true,
    // Closed registration: accounts are created by an admin, never self-service.
    disableSignUp: true,
    // Nobody signs in until their email is verified. Admins can create a user already verified.
    requireEmailVerification: true,
    // The length, as in PasswordSchema; the rest of its rules are applied by the hook below.
    minPasswordLength: 12,
    maxPasswordLength: 128,
    // "Forgot password", and also how a user created without one chooses their first. The link
    // is valid for an hour (the default) and works once.
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetLink({ to: user.email, name: user.name, url })
    },
    // Changing a password signs it out everywhere else.
    revokeSessionsOnPasswordReset: true,
    // Using the emailed link proves they can read that mailbox, so it also verifies the address.
    // Without this, someone invited to choose a password would still be blocked at sign-in.
    onPasswordReset: async ({ user }) => {
      if (!user.emailVerified) {
        await db.update(userTable).set({ emailVerified: true }).where(eq(userTable.id, user.id))
      }
    },
  },
  emailVerification: {
    // An unverified user who tries to sign in (right password) is sent a fresh link.
    sendOnSignIn: true,
    // Using the link signs them in, so they can land on the dashboard.
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationLink({ to: user.email, name: user.name, url: afterVerifyUrl(url) })
    },
  },
  // Covers requests through the HTTP handler (/api/auth/*). On by default only in
  // production, so it is enabled explicitly. In-memory: per process, reset on restart.
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
    },
  },
  // Every password rule, on every endpoint that sets one.
  hooks: { before: enforcePasswordRules },
  plugins: [admin(), tanstackStartCookies()],
})

export type Session = typeof auth.$Infer.Session
export type User = typeof auth.$Infer.Session.user
