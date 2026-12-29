import { describe, expect, it } from "vite-plus/test"

import {
  anniversariesWithin,
  combineHouseholdAnniversaries,
  upcomingAnniversary,
} from "./anniversaries"

const on = (year: number, month: number, day: number) => ({ year, month, day })

describe("upcomingAnniversary", () => {
  it("is 0 days away on the day, with the years married", () => {
    expect(upcomingAnniversary("2015-06-20", on(2026, 6, 20))).toEqual({
      month: 6,
      day: 20,
      daysAway: 0,
      turns: 11,
    })
  })

  it("counts the days to a later anniversary and rolls to next year after it passes", () => {
    expect(upcomingAnniversary("2015-06-25", on(2026, 6, 20))?.daysAway).toBe(5)
    expect(upcomingAnniversary("2015-06-10", on(2026, 6, 20))?.daysAway).toBe(355)
  })

  it("looks back a couple of days, including across the new year", () => {
    expect(upcomingAnniversary("2015-06-18", on(2026, 6, 20), 2)).toMatchObject({
      daysAway: -2,
      turns: 11,
    })
    expect(upcomingAnniversary("2015-12-30", on(2027, 1, 1), 2)).toMatchObject({
      daysAway: -2,
      turns: 11,
    })
  })

  it("looks ahead across the new year", () => {
    expect(upcomingAnniversary("2015-01-05", on(2026, 12, 28))).toMatchObject({
      daysAway: 8,
      turns: 12,
    })
  })

  it("keeps 29 February on 28 February in a year with no leap day", () => {
    expect(upcomingAnniversary("2016-02-29", on(2027, 2, 20))).toMatchObject({
      month: 2,
      day: 28,
      daysAway: 8,
      turns: 11,
    })
  })

  it("has no years married in the wedding year itself", () => {
    expect(upcomingAnniversary("2026-03-01", on(2026, 3, 1))).toMatchObject({
      daysAway: 0,
      turns: null,
    })
  })

  it("is null when missing, malformed or a date that has not happened yet", () => {
    expect(upcomingAnniversary(null, on(2026, 6, 20))).toBeNull()
    expect(upcomingAnniversary("soon", on(2026, 6, 20))).toBeNull()
    expect(upcomingAnniversary("2026-06-21", on(2026, 6, 20))).toBeNull()
    expect(upcomingAnniversary("2030-01-01", on(2026, 6, 20))).toBeNull()
  })
})

describe("anniversariesWithin", () => {
  const people = [
    { name: "Zed", anniversary: "2010-01-02" },
    { name: "Amy", anniversary: "2012-01-02" },
    { name: "Bob", anniversary: "2000-12-31" },
    { name: "Far", anniversary: "2000-02-20" },
    { name: "None", anniversary: null },
  ]

  it("lists the window soonest first, then by name, across the year end", () => {
    const list = anniversariesWithin(people, on(2026, 12, 30))
    expect(list.map((p) => [p.name, p.daysAway])).toEqual([
      ["Bob", 1],
      ["Amy", 3],
      ["Zed", 3],
    ])
  })

  it("includes the last two days and the last day of the window, not the day after", () => {
    const one = (anniversary: string) =>
      anniversariesWithin([{ name: "A", anniversary }], on(2026, 6, 10))
    expect(one("2000-06-08")).toHaveLength(1)
    expect(one("2000-06-07")).toHaveLength(0)
    expect(one("2000-07-10")).toHaveLength(1)
    expect(one("2000-07-11")).toHaveLength(0)
  })

  it("is empty when nobody has one in the window", () => {
    expect(anniversariesWithin(people, on(2026, 6, 1))).toEqual([])
  })
})

describe("combineHouseholdAnniversaries", () => {
  const spouse = (
    id: string,
    first: string | null,
    last: string | null,
    householdId: string | null = "h1",
    anniversary: string | null = "2015-06-20",
    primaryContactId: string | null = null,
  ) => ({ id, householdId, primaryContactId, first, last, anniversary })

  it("joins a couple in one household with an ampersand and one surname", () => {
    const [entry, ...rest] = combineHouseholdAnniversaries([
      spouse("2", "Bob", "Smith"),
      spouse("1", "Ann", "Smith"),
    ])
    expect(rest).toEqual([])
    expect(entry).toMatchObject({ id: "1", ids: ["1", "2"], name: "Ann & Bob Smith" })
  })

  it("opens the primary contact first, falling back to the first member", () => {
    const couple = (primary: string | null) =>
      combineHouseholdAnniversaries([
        spouse("1", "Ann", "Smith", "h1", "2015-06-20", primary),
        spouse("2", "Bob", "Smith", "h1", "2015-06-20", primary),
      ])[0]
    expect(couple("2")).toMatchObject({ id: "2", ids: ["1", "2"], name: "Ann & Bob Smith" })
    expect(couple("1")?.id).toBe("1")
    expect(couple(null)?.id).toBe("1")
    expect(couple("someone-else")?.id).toBe("1")
  })

  it("keeps both full names when the surnames differ", () => {
    const [entry] = combineHouseholdAnniversaries([
      spouse("1", "Ann", "Smith"),
      spouse("2", "Bob", "Jones"),
    ])
    expect(entry?.name).toBe("Ann Smith & Bob Jones")
  })

  it("leaves people in different households, or with different dates, on their own rows", () => {
    expect(
      combineHouseholdAnniversaries([
        spouse("1", "Ann", "Smith"),
        spouse("2", "Bob", "Smith", "h2"),
      ]),
    ).toHaveLength(2)
    expect(
      combineHouseholdAnniversaries([
        spouse("1", "Ann", "Smith"),
        spouse("2", "Bob", "Smith", "h1", "2016-06-20"),
      ]),
    ).toHaveLength(2)
  })

  it("keeps someone with no household on their own, and skips people with no anniversary", () => {
    const list = combineHouseholdAnniversaries([
      spouse("1", "Ann", "Smith", null),
      spouse("2", "Bob", "Smith", null),
      spouse("3", "Cy", "Smith", "h1", null),
    ])
    expect(list.map((entry) => entry.name)).toEqual(["Ann Smith", "Bob Smith"])
  })

  it("joins more than two with commas and an ampersand, and copes with missing names", () => {
    const [three] = combineHouseholdAnniversaries([
      spouse("1", "Ann", "Smith"),
      spouse("2", "Bob", "Smith"),
      spouse("3", "Cy", "Smith"),
    ])
    expect(three?.name).toBe("Ann, Bob & Cy Smith")
    expect(combineHouseholdAnniversaries([spouse("1", null, null)])[0]?.name).toBe("Unnamed")
  })
})

describe("combineHouseholdAnniversaries thumbnails", () => {
  const spouse = (id: string, photoThumbnail: string | null) => ({
    id,
    householdId: "h",
    primaryContactId: "b",
    first: id,
    last: "Smith",
    anniversary: "2015-06-20",
    photoThumbnail,
  })

  it("shows the photo of the person the row opens", () => {
    const [row] = combineHouseholdAnniversaries([spouse("a", "A"), spouse("b", "B")])
    expect(row).toMatchObject({ id: "b", photoThumbnail: "B" })
  })
})
