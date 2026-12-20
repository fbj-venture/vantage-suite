import { describe, expect, it } from "vite-plus/test"

import { formatPhoneNumber } from "./phone-format"

describe("formatPhoneNumber: local numbers", () => {
  it("puts a space after the first and second 3 digits", () => {
    expect(formatPhoneNumber("0823938947")).toBe("082 393 8947")
  })

  it("starts again from the digits, whatever spacing came in", () => {
    expect(formatPhoneNumber("082 393 8947")).toBe("082 393 8947")
    expect(formatPhoneNumber("(082) 393-8947")).toBe("082 393 8947")
    expect(formatPhoneNumber("08 2393 8947")).toBe("082 393 8947")
  })

  it("copes with short numbers", () => {
    expect(formatPhoneNumber("0823")).toBe("082 3")
    expect(formatPhoneNumber("082393")).toBe("082 393")
    expect(formatPhoneNumber("082")).toBe("082")
  })

  it("keeps any digits beyond the first six together", () => {
    expect(formatPhoneNumber("011555010012")).toBe("011 555 010012")
  })
})

describe("formatPhoneNumber: international numbers", () => {
  it("formats South African numbers as written there", () => {
    expect(formatPhoneNumber("+27823938947")).toBe("+27 82 393 8947")
    expect(formatPhoneNumber("+27 82 393 8947")).toBe("+27 82 393 8947")
  })

  it("splits the country code from the rest by its length", () => {
    expect(formatPhoneNumber("+15551234567")).toBe("+1 555 123 4567") // one digit
    expect(formatPhoneNumber("+442071234567")).toBe("+44 207 123 4567") // two digits
    expect(formatPhoneNumber("+263771234567")).toBe("+263 771 234 567") // three digits
  })

  it("groups the rest in threes, ending with three or four digits", () => {
    expect(formatPhoneNumber("+491512345678")).toBe("+49 151 234 5678") // ten digits
    expect(formatPhoneNumber("+49151234567")).toBe("+49 151 234 567") // nine
  })

  it("never leaves a group of one or two at the end", () => {
    expect(formatPhoneNumber("+4915123456789")).toBe("+49 151 234 56 789") // eleven
    expect(formatPhoneNumber("+4915123456")).toBe("+49 151 23 456") // eight
  })
})

describe("formatPhoneNumber: anything else", () => {
  it("returns text that is not a plain number as given, trimmed", () => {
    expect(formatPhoneNumber("  082 393 8947 ext 2 ")).toBe("082 393 8947 ext 2")
    expect(formatPhoneNumber("n/a")).toBe("n/a")
  })

  it("returns an empty string for nothing", () => {
    expect(formatPhoneNumber("   ")).toBe("")
  })
})
