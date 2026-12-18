import { auth } from "#/lib/auth"
import { captureEmailFailure } from "./email-failures"

export type PasswordLinkResult = { ok: true } | { ok: false; error: string }

/**
 * Emails someone a link to choose a password: the invitation for a new account, or a reset for an
 * existing one. Using the link also marks their email verified.
 *
 * Better Auth swallows email errors, so the failure is read back from the mailer and returned,
 * which lets the admin screen say the email did not go out. Call only from code that has already checked who is asking.
 */
export async function emailPasswordLink(
  email: string,
  headers: Headers,
): Promise<PasswordLinkResult> {
  try {
    const { error } = await captureEmailFailure(() =>
      auth.api.requestPasswordReset({
        body: { email, redirectTo: "/reset-password" },
        headers,
      }),
    )
    if (error) return { ok: false, error }
    return { ok: true }
  } catch (error) {
    console.error("Could not send password link email", error)
    return { ok: false, error: "The email could not be sent." }
  }
}
