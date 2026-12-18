import { auth } from "#/lib/auth"
import { captureEmailFailure } from "./email-failures"

export type VerificationLinkResult = { ok: true } | { ok: false; error: string }

/**
 * Emails someone a link to confirm their address. Used after an admin changes it.
 *
 * Better Auth swallows email errors, so the failure is read back from the mailer and returned,
 * which lets the admin screen say the email did not go out. Call only from code that has already
 * checked who is asking.
 */
export async function emailVerificationLink(email: string): Promise<VerificationLinkResult> {
  try {
    const { error } = await captureEmailFailure(() =>
      // No headers on purpose: with a session, Better Auth only allows sending to the signed-in
      // user's own address (the admin's) and refuses with "Email mismatch". Without one it looks
      // the user up by email.
      auth.api.sendVerificationEmail({ body: { email, callbackURL: "/" } }),
    )
    if (error) return { ok: false, error }
    return { ok: true }
  } catch (error) {
    console.error("Could not send verification email", error)
    return { ok: false, error: "The email could not be sent." }
  }
}
