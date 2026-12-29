import * as v from "valibot"

import { PasswordSchema } from "./password"

const Confirmation = v.pipe(v.string("Confirm the password"), v.nonEmpty("Confirm the password"))
const MISMATCH = "Passwords do not match"

/** The confirmation on its own: filled in, and the same as the password, however weak that is. */
export const ConfirmPasswordSchema = v.pipe(
  v.object({ password: v.string(), confirmPassword: Confirmation }),
  v.forward(
    v.partialCheck(
      [["password"], ["confirmPassword"]],
      (input) => input.password === input.confirmPassword,
      MISMATCH,
    ),
    ["confirmPassword"],
  ),
)

/**
 * A new password typed twice, for the reset-password form. The password follows the shared
 * password rules; the confirmation must match it.
 */
export const NewPasswordSchema = v.pipe(
  v.object({
    password: PasswordSchema,
    confirmPassword: Confirmation,
  }),
  v.forward(
    v.partialCheck(
      [["password"], ["confirmPassword"]],
      (input) => input.password === input.confirmPassword,
      MISMATCH,
    ),
    ["confirmPassword"],
  ),
)

export type NewPasswordInput = v.InferInput<typeof NewPasswordSchema>
