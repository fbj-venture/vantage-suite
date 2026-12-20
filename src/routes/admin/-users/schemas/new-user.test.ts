import * as v from "valibot"
import { describe, expect, it } from "vite-plus/test"

import { confirmPasswordError, NewUserSchema, passwordError } from "./new-user"

const GOOD = "Correct-Horse9"
const base = { name: "Jo Smith", email: "jo@example.org", role: "user" }
const issuesOf = (input: unknown) => {
  const result = v.safeParse(NewUserSchema, input)
  return result.success ? [] : result.issues.map((i) => `${String(i.path?.[0]?.key)}: ${i.message}`)
}

describe("NewUserSchema", () => {
  it("accepts 'send a link' with no password at all", () => {
    expect(
      issuesOf({ ...base, emailVerification: "send", password: "", confirmPassword: "" }),
    ).toEqual([])
  })

  it("ignores a password that is typed but not being set", () => {
    expect(
      issuesOf({ ...base, emailVerification: "send", password: "weak", confirmPassword: "nope" }),
    ).toEqual([])
  })

  it("accepts a verified user with a strong, confirmed password", () => {
    expect(
      issuesOf({ ...base, emailVerification: "verified", password: GOOD, confirmPassword: GOOD }),
    ).toEqual([])
  })

  it("rejects a weak password when verified, with the first broken rule", () => {
    expect(
      issuesOf({
        ...base,
        emailVerification: "verified",
        password: "short",
        confirmPassword: "short",
      }),
    ).toEqual(["password: Password must be at least 12 characters"])
  })

  it("rejects a missing confirmation when verified", () => {
    const issues = issuesOf({
      ...base,
      emailVerification: "verified",
      password: GOOD,
      confirmPassword: "",
    })
    expect(issues).toContain("confirmPassword: Confirm the password")
  })

  it("rejects a confirmation that does not match when verified", () => {
    expect(
      issuesOf({
        ...base,
        emailVerification: "verified",
        password: GOOD,
        confirmPassword: GOOD + "!",
      }),
    ).toEqual(["confirmPassword: Passwords do not match"])
  })

  it("rejects an unknown verification mode", () => {
    expect(
      issuesOf({ ...base, emailVerification: "skip", password: "", confirmPassword: "" }),
    ).toEqual(["emailVerification: Choose how the email is verified"])
  })

  it("still applies the profile rules", () => {
    expect(
      issuesOf({
        ...base,
        email: "nope",
        emailVerification: "send",
        password: "",
        confirmPassword: "",
      }),
    ).toEqual(["email: Enter a valid email address"])
  })
})

describe("passwordError", () => {
  it("never complains when a link is being sent", () => {
    expect(passwordError("send", "")).toBeUndefined()
  })

  it("returns the first broken rule as a message object", () => {
    expect(passwordError("verified", "short")).toEqual({
      message: "Password must be at least 12 characters",
    })
  })

  it("returns nothing for an acceptable password", () => {
    expect(passwordError("verified", GOOD)).toBeUndefined()
  })
})

describe("confirmPasswordError", () => {
  it("never complains when a link is being sent", () => {
    expect(confirmPasswordError("send", "a", "b")).toBeUndefined()
  })

  it("requires the confirmation, then a match", () => {
    expect(confirmPasswordError("verified", GOOD, "")).toEqual({ message: "Confirm the password" })
    expect(confirmPasswordError("verified", GOOD, "other")).toEqual({
      message: "Passwords do not match",
    })
    expect(confirmPasswordError("verified", GOOD, GOOD)).toBeUndefined()
  })
})
