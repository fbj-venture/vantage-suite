import { describe, expect, it } from "vite-plus/test"

import {
  nextDate,
  occurrenceDates,
  serviceCount,
  sastDate,
  sastInstant,
  scheduleText,
  timesError,
} from "./service-dates"

describe("occurrenceDates", () => {
  it("steps by weeks, across months and years", () => {
    expect(occurrenceDates("2026-12-20", "week", 1, 3)).toEqual([
      "2026-12-20",
      "2026-12-27",
      "2027-01-03",
    ])
    expect(occurrenceDates("2027-01-03", "week", 2, 2)).toEqual(["2027-01-03", "2027-01-17"])
  })

  it("keeps the weekday of the month, such as the first Sunday", () => {
    expect(occurrenceDates("2027-01-03", "month", 1, 3)).toEqual([
      "2027-01-03",
      "2027-02-07",
      "2027-03-07",
    ])
    expect(occurrenceDates("2027-01-03", "month", 2, 2)).toEqual(["2027-01-03", "2027-03-07"])
  })

  it("takes a fifth weekday to mean the last of each month", () => {
    expect(occurrenceDates("2027-01-31", "month", 1, 3)).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-28",
    ])
  })
})

describe("nextDate", () => {
  it("is one step after the last", () => {
    expect(nextDate("2026-12-27", "week", 1)).toBe("2027-01-03")
  })
})

describe("serviceCount", () => {
  it("comes from the template, or is asked for when it repeats", () => {
    expect(serviceCount("once", null, 9)).toBe(1)
    expect(serviceCount("fixed", 6, 9)).toBe(6)
    expect(serviceCount("repeating", null, 9)).toBe(9)
  })

  it("stays between 1 and 52", () => {
    expect(serviceCount("repeating", null, 0)).toBe(1)
    expect(serviceCount("repeating", null, 100)).toBe(52)
    expect(serviceCount("repeating", null, Number.NaN)).toBe(1)
  })
})

describe("South African time", () => {
  it("turns a date and time into an instant and back", () => {
    expect(sastInstant("2027-01-03", "09:00").toISOString()).toBe("2027-01-03T07:00:00.000Z")
    expect(sastDate(new Date("2027-01-02T23:00:00Z"))).toBe("2027-01-03")
  })
})

describe("timesError", () => {
  it("needs both times, the end after the start", () => {
    expect(timesError("09:00", "10:30")).toBeNull()
    expect(timesError("", "10:30")).not.toBeNull()
    expect(timesError("10:00", "10:00")).not.toBeNull()
    expect(timesError("10:00", "09:00")).not.toBeNull()
  })
})

describe("scheduleText", () => {
  const weekly = {
    frequency: "repeating",
    repeatEvery: 1,
    repeatUnit: "week",
    occurrences: null,
    startTime: "09:00",
    endTime: "10:30",
  } as const

  it("says how often and when", () => {
    expect(scheduleText(weekly)).toBe("Every week · 09:00–10:30")
    expect(scheduleText({ ...weekly, frequency: "fixed", occurrences: 6, repeatEvery: 2 })).toBe(
      "6 services, every 2 weeks · 09:00–10:30",
    )
    expect(scheduleText({ ...weekly, frequency: "once" })).toBe("Single event · 09:00–10:30")
  })

  it("says when there are no times yet", () => {
    expect(scheduleText({ ...weekly, repeatUnit: "month", startTime: null })).toBe(
      "Every month · no times set",
    )
  })
})
