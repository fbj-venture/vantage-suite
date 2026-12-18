/**
 * Outgoing email. No provider is configured yet, so nothing is actually sent.
 *
 * In development the message is printed to the server console so the link can be copied.
 * In production this throws on purpose: a verification email that silently goes nowhere would
 * leave people unable to sign in with no clue why. Replace the body with a real provider
 * (Resend, SMTP, ...) and both cases are covered.
 */
export async function sendPasswordResetLink({ to, url }: { to: string; url: string }) {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Email sending is not configured: choose a mail provider in src/server/mailer.ts",
    )
  }
  console.log(`\n[mailer] Password link for ${to}:\n${url}\n`)
}

export async function sendVerificationLink({ to, url }: { to: string; url: string }) {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Email sending is not configured: choose a mail provider in src/server/mailer.ts",
    )
  }
  console.log(`\n[mailer] Verification link for ${to}:\n${url}\n`)
}
