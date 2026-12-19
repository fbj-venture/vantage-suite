import * as v from "valibot"
import { describe, expect, it } from "vite-plus/test"

import { NewPasswordSchema } from "./new-password"

const GOOD = "Correct-Horse9"
const issuesOf = (input: unknown) => {
  const result = v.safeParse(NewPasswordSchema, input)
  return result.success ? [] : result.issues.map((i) => i.path?.[0]?.key + ": " + i.message)
}

describe("NewPasswordSchema", () => {
  it("accepts a strong password that is confirmed", () => {
    expect(issuesOf({ password: GOOD, confirmPassword: GOOD })).toEqual([])
  })

  it("rejects a confirmation that does not match", () => {
    expect(issuesOf({ password: GOOD, confirmPassword: GOOD + "x" })).toEqual([
      "confirmPassword: Passwords do not match",
    ])
  })

  it("rejects a missing confirmation", () => {
    expect(issuesOf({ password: GOOD, confirmPassword: "" })).toContain(
      "confirmPassword: Confirm the password",
    )
  })

  it("applies the shared password rules to the password", () => {
    expect(issuesOf({ password: "short", confirmPassword: "short" })).toContain(
      "password: Password must be at least 12 characters",
    )
  })
})
