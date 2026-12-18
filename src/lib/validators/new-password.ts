import * as v from "valibot"

import { PasswordSchema } from "./password"

/**
 * A new password typed twice, for the reset-password form. The password follows the shared
 * password rules; the confirmation must match it.
 */
export const NewPasswordSchema = v.pipe(
  v.object({
    password: PasswordSchema,
    confirmPassword: v.pipe(v.string("Confirm the password"), v.nonEmpty("Confirm the password")),
  }),
  v.forward(
    v.partialCheck(
      [["password"], ["confirmPassword"]],
      (input) => input.password === input.confirmPassword,
      "Passwords do not match",
    ),
    ["confirmPassword"],
  ),
)

export type NewPasswordInput = v.InferInput<typeof NewPasswordSchema>
