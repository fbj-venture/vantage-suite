import { describe, expect, it } from "vite-plus/test"

import { blockoutError, unavailableFrom } from "./blockout-rules"

describe("blockoutError", () => {
  const today = "2026-12-28"

  it.each([
    { from: "2026-12-28", to: "2026-12-28" },
    { from: "2027-01-01", to: "2027-01-05" },
    // Already begun, and still running.
    { from: "2026-12-01", to: "2026-12-28" },
  ])("allows $from to $to", ({ from, to }) => {
    expect(blockoutError(from, to, today)).toBeNull()
  })

  it("refuses a last date before the first", () => {
    expect(blockoutError("2027-01-05", "2027-01-01", today)).toBe(
      "The last date cannot be before the first.",
    )
  })

  it("refuses one that has already ended", () => {
    expect(blockoutError("2026-12-01", "2026-12-27", today)).toBe(
      "A blockout must end today or later.",
    )
  })
})

describe("unavailableFrom", () => {
  it("gives each person once, with their reasons", () => {
    expect(
      unavailableFrom([
        { personId: "a", reason: "Holiday" },
        { personId: "a", reason: "Exams" },
        { personId: "a", reason: "Holiday" },
        { personId: "b", reason: null },
      ]),
    ).toEqual({ a: "Holiday; Exams", b: null })
  })
})
