import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { admin } from "better-auth/plugins"
import { tanstackStartCookies } from "better-auth/tanstack-start"
import { ENV } from "varlock/env"

import { sendVerificationLink } from "#/server/mailer"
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
  },
  emailVerification: {
    // An unverified user who tries to sign in (right password) is sent a fresh link.
    sendOnSignIn: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationLink({ to: user.email, url })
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
