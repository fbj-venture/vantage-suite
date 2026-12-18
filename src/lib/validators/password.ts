import * as v from "valibot"

export const PASSWORD_MIN_LENGTH = 12
export const PASSWORD_MAX_LENGTH = 128

/** Special characters that are safe to type into web forms, URLs aside. At least one is required. */
export const PASSWORD_SPECIAL_CHARACTERS = "!@#$%^&*()_+-=[]{}:;,.?~"

const escapeForCharacterClass = (chars: string) => chars.replace(/[\\\]^-]/g, "\\$&")
const SPECIAL_CHARACTER = new RegExp(`[${escapeForCharacterClass(PASSWORD_SPECIAL_CHARACTERS)}]`)

/** One-line description of the rules, for a hint under a password field. */
export const PASSWORD_RULES_HINT = `At least ${PASSWORD_MIN_LENGTH} characters, with an uppercase letter, a lowercase letter, a digit and a special character (${PASSWORD_SPECIAL_CHARACTERS}).`

/**
 * The password strength rules, as a Valibot schema to drop into any form or server validation:
 *
 *   v.object({ password: PasswordSchema })
 *
 * Every rule that fails is reported, in the order below, so `issues[0]` is the most basic problem
 * (empty before too short before missing character types).
 */
export const PasswordSchema = v.pipe(
  v.string("Enter a password"),
  v.nonEmpty("Password is required"),
  v.minLength(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`),
  v.maxLength(PASSWORD_MAX_LENGTH, "Password is too long"),
  v.regex(/\p{Lu}/u, "Password needs an uppercase letter"),
  v.regex(/\p{Ll}/u, "Password needs a lowercase letter"),
  v.regex(/\d/, "Password needs a digit"),
  v.regex(SPECIAL_CHARACTER, "Password needs a special character, such as ! @ # $ % * ?"),
)

/** Every rule the password breaks, as messages. Empty when it is acceptable. */
export function passwordIssues(password: string): string[] {
  const result = v.safeParse(PasswordSchema, password)
  return result.success ? [] : result.issues.map((issue) => issue.message)
}
