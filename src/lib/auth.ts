import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { eq } from "drizzle-orm"
import { admin } from "better-auth/plugins"
import { tanstackStartCookies } from "better-auth/tanstack-start"
import { ENV } from "varlock/env"

import { user as userTable } from "#/db/schema"
import { sendPasswordResetLink, sendVerificationLink } from "#/server/mailer"
import { db } from "../db/index.ts"

export const auth = betterAuth({
  baseURL: ENV.BETTER_AUTH_URL,
  secret: ENV.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: {
    enabled: true,
    // Closed registration: accounts are created by an admin, never self-service.
    disableSignUp: true,
    // Nobody signs in until their email is verified. Admins can create a user already verified.
    requireEmailVerification: true,
    // Same rules as PasswordSchema (src/lib/validators/password.ts); Better Auth enforces the
    // length on its side too, whichever way a password is set.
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
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationLink({ to: user.email, name: user.name, url })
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
  plugins: [admin(), tanstackStartCookies()],
})

export type Session = typeof auth.$Infer.Session
export type User = typeof auth.$Infer.Session.user
