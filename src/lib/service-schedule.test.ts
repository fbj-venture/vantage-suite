import { describe, expect, it } from "vite-plus/test"

import { formatServiceDate, groupByMonth, upcomingWindow } from "./service-schedule"

const at = (iso: string) => new Date(iso)

describe("upcomingWindow", () => {
  it("runs from the start of today to the end of the same day a year on, South African time", () => {
    const { from, to } = upcomingWindow(at("2026-12-26T12:00:00+02:00"))
    expect(from).toEqual(at("2026-12-26T00:00:00+02:00"))
    expect(to).toEqual(at("2027-12-27T00:00:00+02:00"))
  })

  it("takes the South African day when UTC is still on the one before", () => {
    const { from } = upcomingWindow(at("2026-12-26T23:30:00Z"))
    expect(from).toEqual(at("2026-12-27T00:00:00+02:00"))
  })
})

describe("formatServiceDate", () => {
  it("gives the weekday, date and time in South Africa", () => {
    expect(formatServiceDate(at("2027-01-03T07:00:00Z"))).toBe("Sunday 3 January, 09:00")
    expect(formatServiceDate(at("2027-01-03T22:05:00Z"))).toBe("Monday 4 January, 00:05")
  })
})

describe("groupByMonth", () => {
  it("groups ordered services by South African month and year", () => {
    const services = [
      { id: "a", startsAt: at("2026-12-27T07:00:00Z") },
      { id: "b", startsAt: at("2026-12-31T22:30:00Z") }, // 1 January in South Africa
      { id: "c", startsAt: at("2027-01-10T07:00:00Z") },
      { id: "d", startsAt: at("2027-12-05T07:00:00Z") },
    ]
    expect(groupByMonth(services).map((m) => [m.label, m.services.map((s) => s.id)])).toEqual([
      ["December 2026", ["a"]],
      ["January 2027", ["b", "c"]],
      ["December 2027", ["d"]],
    ])
  })

  it("gives no months for no services", () => {
    expect(groupByMonth([])).toEqual([])
  })
})
