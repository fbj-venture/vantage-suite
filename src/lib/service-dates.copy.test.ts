import { describe, expect, it } from "vite-plus/test"

import { copySchedule } from "./service-dates"

const once = { frequency: "once", repeatEvery: 1, repeatUnit: "week" } as const

describe("copySchedule", () => {
  it("starts a week after the service, and runs weekly, with no template", () => {
    expect(copySchedule("2027-01-03", null, "2026-12-27")).toEqual({
      repeatEvery: 1,
      repeatUnit: "week",
      first: "2027-01-10",
    })
  })

  it("keeps the interval of a template that repeats", () => {
    const template = { frequency: "repeating", repeatEvery: 2, repeatUnit: "week" } as const
    expect(copySchedule("2027-01-03", template, "2026-12-27").first).toBe("2027-01-17")
    expect(copySchedule("2027-01-03", once, "2026-12-27").first).toBe("2027-01-10")
  })

  it("moves on until the date has not passed, today included", () => {
    expect(copySchedule("2026-12-06", null, "2026-12-27").first).toBe("2026-12-27")
    expect(copySchedule("2026-12-06", null, "2026-12-28").first).toBe("2027-01-03")
  })

  it("keeps a monthly service on the same weekday of the month", () => {
    const monthly = { frequency: "fixed", repeatEvery: 1, repeatUnit: "month" } as const
    expect(copySchedule("2026-10-04", monthly, "2026-12-27").first).toBe("2027-01-03")
  })
})
