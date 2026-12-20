import { describe, expect, it } from "vite-plus/test"

import { birthdaysWithin, daysAwayLabel, upcomingBirthday } from "./birthdays"

const on = (year: number, month: number, day: number) => ({ year, month, day })
const born = (birthYear: number | null, birthMonth: number | null, birthDay: number | null) => ({
  birthYear,
  birthMonth,
  birthDay,
})

describe("upcomingBirthday", () => {
  it("is 0 days away on the day, with the age they turn", () => {
    expect(upcomingBirthday(born(1985, 3, 14), on(2026, 3, 14))).toEqual({
      month: 3,
      day: 14,
      daysAway: 0,
      turns: 41,
    })
  })

  it("counts the days to a later birthday this year", () => {
    expect(upcomingBirthday(born(2000, 3, 20), on(2026, 3, 14))?.daysAway).toBe(6)
  })

  it("with a look back, a birthday up to that many days ago still counts", () => {
    expect(upcomingBirthday(born(2000, 3, 12), on(2026, 3, 14), 2)).toMatchObject({
      daysAway: -2,
      turns: 26,
    })
    expect(upcomingBirthday(born(2000, 3, 11), on(2026, 3, 14), 2)?.daysAway).toBe(362)
  })

  it("looks back across the new year", () => {
    expect(upcomingBirthday(born(1990, 12, 30), on(2027, 1, 1), 2)).toMatchObject({
      daysAway: -2,
      turns: 36,
    })
  })

  it("rolls to next year once this year's birthday has passed", () => {
    const next = upcomingBirthday(born(2000, 3, 10), on(2026, 3, 14))
    expect(next?.daysAway).toBe(361)
    expect(next?.turns).toBe(27)
  })

  it("crosses the new year", () => {
    const next = upcomingBirthday(born(1990, 1, 5), on(2026, 12, 28))
    expect(next?.daysAway).toBe(8)
    expect(next?.turns).toBe(37)
  })

  it("shows no age when the birth year is unknown", () => {
    expect(upcomingBirthday(born(null, 6, 1), on(2026, 5, 30))).toEqual({
      month: 6,
      day: 1,
      daysAway: 2,
      turns: null,
    })
  })

  it("keeps 29 February on 28 February in a year with no leap day", () => {
    const next = upcomingBirthday(born(2000, 2, 29), on(2027, 2, 20))
    expect(next).toMatchObject({ month: 2, day: 28, daysAway: 8, turns: 27 })
  })

  it("keeps 29 February in a leap year", () => {
    expect(upcomingBirthday(born(2000, 2, 29), on(2028, 2, 20))).toMatchObject({
      month: 2,
      day: 29,
      daysAway: 9,
      turns: 28,
    })
  })

  it("finds next year's 29 February from late in a non-leap year", () => {
    expect(upcomingBirthday(born(2000, 2, 29), on(2027, 12, 31))).toMatchObject({
      month: 2,
      day: 29,
      daysAway: 60,
    })
  })

  it("has nothing without a month and day", () => {
    expect(upcomingBirthday(born(1990, null, null), on(2026, 1, 1))).toBeNull()
  })

  it("shows no age for a birth year that is not in the past", () => {
    expect(upcomingBirthday(born(2026, 6, 1), on(2026, 5, 30))?.turns).toBeNull()
  })
})

describe("birthdaysWithin", () => {
  const people = [
    { name: "Zed", ...born(1980, 1, 2) },
    { name: "Amy", ...born(1990, 1, 2) },
    { name: "Bob", ...born(null, 12, 31) },
    { name: "Far", ...born(1970, 2, 20) },
    { name: "None", ...born(1970, null, null) },
  ]

  it("lists the next 30 days soonest first, then by name, across the year end", () => {
    const list = birthdaysWithin(people, on(2026, 12, 30))
    expect(list.map((p) => p.name)).toEqual(["Bob", "Amy", "Zed"])
    expect(list.map((p) => p.daysAway)).toEqual([1, 3, 3])
  })

  it("includes the last day of the window and leaves out the day after", () => {
    expect(birthdaysWithin([{ name: "A", ...born(1990, 1, 29) }], on(2026, 12, 30))).toHaveLength(1)
    expect(birthdaysWithin([{ name: "A", ...born(1990, 1, 30) }], on(2026, 12, 30))).toHaveLength(0)
  })

  it("includes the last two days, earliest first", () => {
    const list = birthdaysWithin(
      [
        { name: "Now", ...born(1990, 6, 10) },
        { name: "Gone", ...born(1990, 6, 8) },
        { name: "Older", ...born(1990, 6, 7) },
      ],
      on(2026, 6, 10),
    )
    expect(list.map((p) => [p.name, p.daysAway])).toEqual([
      ["Gone", -2],
      ["Now", 0],
    ])
  })

  it("is empty when nobody has a birthday in the window", () => {
    expect(birthdaysWithin(people, on(2026, 6, 1))).toEqual([])
  })
})

describe("daysAwayLabel", () => {
  it("reads naturally", () => {
    expect(daysAwayLabel(0)).toBe("Today")
    expect(daysAwayLabel(1)).toBe("Tomorrow")
    expect(daysAwayLabel(5)).toBe("in 5 days")
    expect(daysAwayLabel(-1)).toBe("Yesterday")
    expect(daysAwayLabel(-2)).toBe("2 days ago")
  })
})
