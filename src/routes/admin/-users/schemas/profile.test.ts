import * as v from "valibot"
import { describe, expect, it } from "vite-plus/test"

import { ProfileSchema, UpdateProfileSchema } from "./profile"

const valid = { name: "Jo Smith", email: "jo@example.org", role: "user" }
const parse = (input: unknown) => v.safeParse(ProfileSchema, input)

describe("ProfileSchema", () => {
  it("accepts a name, email and role", () => {
    expect(parse(valid).success).toBe(true)
  })

  it("trims the name and trims and lower-cases the email", () => {
    const result = parse({ name: "  Jo Smith ", email: "  Jo@Example.ORG ", role: "admin" })
    expect(result.success && result.output).toEqual({
      name: "Jo Smith",
      email: "jo@example.org",
      role: "admin",
    })
  })

  it("requires a name, ignoring whitespace", () => {
    const result = parse({ ...valid, name: "   " })
    expect(!result.success && result.issues[0]?.message).toBe("Name is required")
  })

  it.each(["", "not-an-email", "jo@", "@example.org"])("rejects the email %j", (email) => {
    expect(parse({ ...valid, email }).success).toBe(false)
  })

  it("only allows the user and admin roles", () => {
    expect(parse({ ...valid, role: "superuser" }).success).toBe(false)
    expect(parse({ ...valid, role: "admin" }).success).toBe(true)
  })

  it("rejects missing fields", () => {
    expect(parse({}).success).toBe(false)
  })
})

describe("UpdateProfileSchema", () => {
  it("also requires the id of the user being edited", () => {
    expect(v.safeParse(UpdateProfileSchema, valid).success).toBe(false)
    expect(v.safeParse(UpdateProfileSchema, { ...valid, userId: "" }).success).toBe(false)
    expect(v.safeParse(UpdateProfileSchema, { ...valid, userId: "u1" }).success).toBe(true)
  })
})
