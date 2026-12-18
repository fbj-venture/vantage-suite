import { sendEmail } from "#/email/send"
import { passwordResetEmail } from "#/email/templates/password-reset"
import { verifyEmailMessage } from "#/email/templates/verify-email"
import { reportEmailFailure } from "./email-failures"

/**
 * What Better Auth calls to email people. The sending itself, and the templates, live in
 * src/email (Resend; with no API key in development the message is printed to the server console).
 * The links are built by Better Auth from BETTER_AUTH_URL, so set that to the public address in
 * production.
 */

/** The "choose a password" email: both "forgot password" and a new account with no password. */
export async function sendPasswordResetLink({
  to,
  name,
  url,
}: {
  to: string
  name?: string | null
  url: string
}) {
  const result = await sendEmail(await passwordResetEmail({ to, name, url }))
  if (!result.ok) {
    // Better Auth swallows what is thrown here and logs it. Admin actions read the failure back
    // through captureEmailFailure; the public form deliberately does not tell the visitor.
    reportEmailFailure(result.error)
    throw new Error(`Password reset email failed: ${result.error}`)
  }
}

/** "Confirm your email": sent when an unverified user tries to sign in. */
export async function sendVerificationLink({
  to,
  name,
  url,
}: {
  to: string
  name?: string | null
  url: string
}) {
  const result = await sendEmail(await verifyEmailMessage({ to, name, url }))
  if (!result.ok) {
    reportEmailFailure(result.error)
    throw new Error(`Verification email failed: ${result.error}`)
  }
}
