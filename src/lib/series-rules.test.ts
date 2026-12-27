import { describe, expect, it } from "vite-plus/test"

import { dayText, matchingSeries, servicesSummary, sortSeries } from "./series-rules"

const at = (date: string, time = "09:00") => new Date(`${date}T${time}:00+02:00`)

describe("dayText", () => {
  it("is the South African date", () => {
    expect(dayText(at("2026-05-03"))).toBe("3 May 2026")
    // 23:30 on 30 April in UTC is already 1 May here.
    expect(dayText(new Date("2026-04-30T23:30:00Z"))).toBe("1 May 2026")
  })
})

describe("servicesSummary", () => {
  it("says when there are none", () => {
    expect(servicesSummary([])).toBe("No services")
  })

  it("gives one date for one service, or several on one day", () => {
    expect(servicesSummary([at("2026-05-03")])).toBe("1 service, 3 May 2026")
    expect(servicesSummary([at("2026-05-03"), at("2026-05-03", "17:00")])).toBe(
      "2 services, 3 May 2026",
    )
  })

  it("gives the first and last date, in any order, with the year once when it is shared", () => {
    expect(servicesSummary([at("2026-06-21"), at("2026-05-03")])).toBe(
      "2 services, 3 May – 21 Jun 2026",
    )
    expect(servicesSummary([at("2025-12-28"), at("2026-01-11")])).toBe(
      "2 services, 28 Dec 2025 – 11 Jan 2026",
    )
  })
})

const series = (title: string, description: string | null = null, ...dates: string[]) => ({
  title,
  description,
  services: dates.map((date) => ({ startsAt: at(date) })),
})

describe("sortSeries", () => {
  it("sorts by title, ignoring case", () => {
    const sorted = sortSeries([series("romans"), series("Advent")])
    expect(sorted.map((s) => s.title)).toEqual(["Advent", "romans"])
  })

  it("orders matching titles by first service, those without services last", () => {
    const none = series("Advent", "none")
    const later = series("Advent", "later", "2026-12-06")
    const earlier = series("Advent", "earlier", "2025-12-07")
    expect(sortSeries([none, later, earlier]).map((s) => s.description)).toEqual([
      "earlier",
      "later",
      "none",
    ])
  })
})

describe("matchingSeries", () => {
  const all = [series("Romans", "Paul's letter"), series("Advent", "Waiting")]

  it("keeps everything for a blank search", () => {
    expect(matchingSeries(all, "  ")).toEqual(all)
  })

  it("finds every word in the title or description, ignoring case", () => {
    expect(matchingSeries(all, "LETTER rom")).toEqual([all[0]])
    expect(matchingSeries(all, "romans waiting")).toEqual([])
  })

  it("copes with no description", () => {
    expect(matchingSeries([series("Psalms")], "psa")).toHaveLength(1)
  })
})
