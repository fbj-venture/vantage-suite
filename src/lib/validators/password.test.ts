import { describe, expect, it } from "vite-plus/test"

import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_SPECIAL_CHARACTERS,
  passwordIssues,
} from "./password"

const GOOD = "Correct-Horse9"

describe("passwordIssues", () => {
  it("accepts a password that meets every rule", () => {
    expect(passwordIssues(GOOD)).toEqual([])
  })

  it("reports an empty password first", () => {
    const [first] = passwordIssues("")
    expect(first).toBe("Password is required")
  })

  it("rejects a password shorter than the minimum", () => {
    const short = "Aa1!" + "x".repeat(PASSWORD_MIN_LENGTH - 5)
    expect(short).toHaveLength(PASSWORD_MIN_LENGTH - 1)
    expect(passwordIssues(short)).toEqual([
      `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
    ])
  })

  it("accepts a password of exactly the minimum and the maximum length", () => {
    const filler = (length: number) => "Aa1!" + "x".repeat(length - 4)
    expect(passwordIssues(filler(PASSWORD_MIN_LENGTH))).toEqual([])
    expect(passwordIssues(filler(PASSWORD_MAX_LENGTH))).toEqual([])
  })

  it("rejects a password over the maximum length", () => {
    const long = "Aa1!" + "x".repeat(PASSWORD_MAX_LENGTH - 3)
    expect(passwordIssues(long)).toEqual(["Password is too long"])
  })

  it.each([
    ["an uppercase letter", "correct-horse9!"],
    ["a lowercase letter", "CORRECT-HORSE9!"],
    ["a digit", "Correct-Horse!!"],
    ["a special character", "CorrectHorse999"],
  ])("rejects a password missing %s", (what, password) => {
    const issues = passwordIssues(password)
    expect(issues).toHaveLength(1)
    expect(issues[0]).toContain(what)
  })

  it("reports every rule that fails", () => {
    // 12 lower-case letters: no uppercase, digit or special character.
    expect(passwordIssues("abcdefghijkl")).toHaveLength(3)
  })

  it.each(PASSWORD_SPECIAL_CHARACTERS.split(""))("accepts %s as the special character", (char) => {
    expect(passwordIssues(`Abcdefghij1${char}`)).toEqual([])
  })

  it("counts non-ASCII letters as upper and lower case", () => {
    expect(passwordIssues("Ünïcödé-pass9")).toEqual([])
  })
})
