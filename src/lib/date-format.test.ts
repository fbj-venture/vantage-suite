import { describe, expect, it } from "vite-plus/test"

import { formatIsoDate, formatIsoDateTime } from "./date-format"

describe("formatIsoDate", () => {
  it("writes year, month and day with leading zeros", () => {
    expect(formatIsoDate(new Date(2026, 0, 5, 9, 3))).toBe("2026-01-05")
    expect(formatIsoDate(new Date(2026, 11, 20, 23, 59))).toBe("2026-12-20")
  })

  it("is empty for a missing date", () => {
    expect(formatIsoDate(null)).toBe("")
    expect(formatIsoDate(undefined)).toBe("")
  })
})

describe("formatIsoDateTime", () => {
  it("adds the time as 24 hour HH:mm", () => {
    expect(formatIsoDateTime(new Date(2026, 0, 5, 9, 3))).toBe("2026-01-05 09:03")
    expect(formatIsoDateTime(new Date(2026, 11, 20, 23, 59))).toBe("2026-12-20 23:59")
  })

  it("is empty for a missing date", () => {
    expect(formatIsoDateTime(null)).toBe("")
  })
})
