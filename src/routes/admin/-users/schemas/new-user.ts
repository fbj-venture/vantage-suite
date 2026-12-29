import * as v from "valibot"

import { ConfirmPasswordSchema } from "#/lib/validators/new-password"
import { passwordIssues } from "#/lib/validators/password"
import { ProfileSchema } from "./profile"

/**
 * The "add manually" form: the profile fields, how the email is verified, and a first password.
 *
 * - "send": the account starts unverified and the user is emailed a link; they cannot sign in
 *   until they use it. No password is set, so the password field is hidden and ignored.
 * - "verified": the admin vouches for the address, so the account can sign in straight away.
 *   Sign-up is closed, so the admin sets the initial password, which must meet the rules in
 *   `#/lib/validators/password`.
 */
export const EMAIL_VERIFICATION = ["send", "verified"] as const
export type EmailVerification = (typeof EMAIL_VERIFICATION)[number]

/**
 * Blur-time check for the password field alone (the form checks one field at a time). Returns
 * the first broken rule as a `{ message }` error, which is what `FieldError` expects, or
 * nothing when the password is fine or none is being set.
 */
export function passwordError(mode: EmailVerification, password: string) {
  if (mode === "send") return undefined
  const [first] = passwordIssues(password)
  return first ? { message: first } : undefined
}

const CONFIRM_REQUIRED = "Confirm the password"
const CONFIRM_MISMATCH = "Passwords do not match"

/** Blur-time check for the confirmation field: filled in, and the same as the password. */
export function confirmPasswordError(mode: EmailVerification, password: string, confirm: string) {
  if (mode === "send") return undefined
  const result = v.safeParse(ConfirmPasswordSchema, { password, confirmPassword: confirm })
  return result.success ? undefined : { message: result.issues[0].message }
}

export const NewUserSchema = v.pipe(
  v.object({
    ...ProfileSchema.entries,
    emailVerification: v.picklist(EMAIL_VERIFICATION, "Choose how the email is verified"),
    password: v.string("Enter a password"),
    confirmPassword: v.string("Confirm the password"),
    // Set when the account is made from a person in People (Select person).
    personId: v.optional(v.pipe(v.string(), v.uuid("That person could not be found"))),
  }),
  // The password only counts when the admin is setting one, i.e. the email is marked verified.
  // Then it must meet every password rule; the message is the first rule it breaks.
  v.forward(
    v.partialCheck(
      [["emailVerification"], ["password"]],
      (input) => input.emailVerification === "send" || passwordIssues(input.password).length === 0,
      (issue) =>
        passwordIssues((issue.input as { password: string }).password)[0] ?? "Invalid password",
    ),
    ["password"],
  ),
  // The confirmation must be filled in and match, again only when a password is being set.
  v.forward(
    v.partialCheck(
      [["emailVerification"], ["confirmPassword"]],
      (input) => input.emailVerification === "send" || input.confirmPassword.length > 0,
      CONFIRM_REQUIRED,
    ),
    ["confirmPassword"],
  ),
  v.forward(
    v.partialCheck(
      [["emailVerification"], ["password"], ["confirmPassword"]],
      (input) => input.emailVerification === "send" || input.password === input.confirmPassword,
      CONFIRM_MISMATCH,
    ),
    ["confirmPassword"],
  ),
)

export type NewUserInput = v.InferInput<typeof NewUserSchema>
