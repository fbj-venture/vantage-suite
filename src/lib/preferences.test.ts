import * as v from "valibot"
import { describe, expect, it } from "vite-plus/test"

import {
  DASHBOARD_ORDER_MAX,
  DEFAULT_TABLE_PAGE_SIZE,
  parsePreferences,
  PreferencesPatchSchema,
  TABLE_PAGE_SIZES,
} from "./preferences"

describe("parsePreferences", () => {
  it("keeps a valid recent people limit and drops an out-of-range one", () => {
    expect(parsePreferences({ peopleRecentLimit: 12 })).toEqual({ peopleRecentLimit: 12 })
    expect(parsePreferences({ peopleRecentLimit: 0, theme: "dark" })).toEqual({ theme: "dark" })
    expect(parsePreferences({ peopleRecentLimit: 21 })).toEqual({})
    expect(parsePreferences({ peopleRecentLimit: 2.5 })).toEqual({})
  })

  it("keeps the People dashboard order separate from the main dashboard order", () => {
    expect(
      parsePreferences({ dashboardOrder: ["people"], peopleDashboardOrder: ["recent"] }),
    ).toEqual({
      dashboardOrder: ["people"],
      peopleDashboardOrder: ["recent"],
    })
  })

  it("keeps valid values", () => {
    expect(parsePreferences({ theme: "dark", dashboardOrder: ["people", "admin"] })).toEqual({
      theme: "dark",
      dashboardOrder: ["people", "admin"],
    })
  })

  it("treats a missing field as unset", () => {
    expect(parsePreferences({})).toEqual({})
    expect(parsePreferences({ theme: "light" })).toEqual({ theme: "light" })
  })

  it.each([null, undefined, "dark", 42, []])("gives defaults for %j", (stored) => {
    expect(parsePreferences(stored)).toEqual({})
  })

  it("drops an invalid field but keeps the valid ones", () => {
    expect(parsePreferences({ theme: "neon", dashboardOrder: ["people"] })).toEqual({
      dashboardOrder: ["people"],
    })
    expect(parsePreferences({ theme: "dark", dashboardOrder: "people" })).toEqual({
      theme: "dark",
    })
  })

  it("drops an order with an empty or non-string entry", () => {
    expect(parsePreferences({ dashboardOrder: ["people", ""] })).toEqual({})
    expect(parsePreferences({ dashboardOrder: ["people", 3] })).toEqual({})
  })

  it("drops an order that is too long", () => {
    const tooMany = Array.from({ length: DASHBOARD_ORDER_MAX + 1 }, (_, i) => `app${i}`)
    expect(parsePreferences({ dashboardOrder: tooMany })).toEqual({})
    expect(parsePreferences({ dashboardOrder: tooMany.slice(0, DASHBOARD_ORDER_MAX) })).toEqual({
      dashboardOrder: tooMany.slice(0, DASHBOARD_ORDER_MAX),
    })
  })

  it("ignores unknown keys", () => {
    expect(parsePreferences({ theme: "dark", fontSize: 20 })).toEqual({ theme: "dark" })
  })
})

describe("PreferencesPatchSchema", () => {
  const parse = (input: unknown) => v.safeParse(PreferencesPatchSchema, input)

  it("accepts a change to one field and leaves the others out", () => {
    const result = parse({ dashboardOrder: ["people"] })
    expect(result.success && result.output).toEqual({ dashboardOrder: ["people"] })
  })

  it("accepts null to clear a field", () => {
    const result = parse({ theme: null })
    expect(result.success && result.output).toEqual({ theme: null })
  })

  it("rejects an invalid value instead of dropping it", () => {
    expect(parse({ theme: "neon" }).success).toBe(false)
    expect(parse({ dashboardOrder: "people" }).success).toBe(false)
    expect(parse({ dashboardOrder: ["people", ""] }).success).toBe(false)
  })

  it("rejects an order that is too long", () => {
    const tooMany = Array.from({ length: DASHBOARD_ORDER_MAX + 1 }, (_, i) => `app${i}`)
    expect(parse({ dashboardOrder: tooMany }).success).toBe(false)
  })

  it("drops unknown keys", () => {
    const result = parse({ theme: "dark", isAdmin: true })
    expect(result.success && result.output).toEqual({ theme: "dark" })
  })
})

describe("tablePageSize", () => {
  it.each(TABLE_PAGE_SIZES)("accepts the offered size %i", (size) => {
    expect(parsePreferences({ tablePageSize: size })).toEqual({ tablePageSize: size })
    expect(v.safeParse(PreferencesPatchSchema, { tablePageSize: size }).success).toBe(true)
  })

  it.each([0, 7, 1000, -10, "25", null, 25.5])(
    "drops the unoffered size %j when reading",
    (size) => {
      expect(parsePreferences({ tablePageSize: size })).toEqual({})
    },
  )

  it.each([0, 7, 1000, "25", 25.5])("rejects the unoffered size %j when saving", (size) => {
    expect(v.safeParse(PreferencesPatchSchema, { tablePageSize: size }).success).toBe(false)
  })

  it("can be cleared back to the default with null", () => {
    const result = v.safeParse(PreferencesPatchSchema, { tablePageSize: null })
    expect(result.success && result.output).toEqual({ tablePageSize: null })
  })

  it("keeps the default among the offered sizes", () => {
    expect(TABLE_PAGE_SIZES).toContain(DEFAULT_TABLE_PAGE_SIZE)
  })
})

describe("PreferencesPatchSchema recent people limit", () => {
  it("accepts 1 to 20 and null, and rejects the rest", () => {
    for (const ok of [1, 7, 20, null]) {
      expect(v.safeParse(PreferencesPatchSchema, { peopleRecentLimit: ok }).success).toBe(true)
    }
    for (const bad of [0, 21, 3.5, "5"]) {
      expect(v.safeParse(PreferencesPatchSchema, { peopleRecentLimit: bad }).success).toBe(false)
    }
  })
})

describe("PreferencesPatchSchema People dashboard order", () => {
  it("accepts a card order and clears it with null, so it is saved and can be reset", () => {
    const patch = v.parse(PreferencesPatchSchema, {
      peopleDashboardOrder: ["recent-people", "search"],
    })
    expect(patch).toEqual({ peopleDashboardOrder: ["recent-people", "search"] })
    expect(v.safeParse(PreferencesPatchSchema, { peopleDashboardOrder: null }).success).toBe(true)
  })

  it("keeps the saved order when read back", () => {
    const stored = JSON.parse(JSON.stringify({ peopleDashboardOrder: ["recent-people", "search"] }))
    expect(parsePreferences(stored).peopleDashboardOrder).toEqual(["recent-people", "search"])
  })

  it("rejects an empty key or too many cards", () => {
    expect(v.safeParse(PreferencesPatchSchema, { peopleDashboardOrder: [""] }).success).toBe(false)
    const tooMany = Array.from({ length: DASHBOARD_ORDER_MAX + 1 }, (_, i) => `card-${i}`)
    expect(v.safeParse(PreferencesPatchSchema, { peopleDashboardOrder: tooMany }).success).toBe(
      false,
    )
  })
})

describe("People dashboard hidden cards", () => {
  it("is saved, read back, and cleared with null", () => {
    const patch = v.parse(PreferencesPatchSchema, { peopleHiddenCards: ["recent-people"] })
    expect(patch).toEqual({ peopleHiddenCards: ["recent-people"] })
    expect(v.safeParse(PreferencesPatchSchema, { peopleHiddenCards: [] }).success).toBe(true)
    expect(v.safeParse(PreferencesPatchSchema, { peopleHiddenCards: null }).success).toBe(true)
    const stored = JSON.parse(JSON.stringify({ peopleHiddenCards: ["search"] }))
    expect(parsePreferences(stored).peopleHiddenCards).toEqual(["search"])
  })

  it("shows every card when nothing is saved or the saved value is invalid", () => {
    expect(parsePreferences({}).peopleHiddenCards).toBeUndefined()
    expect(parsePreferences({ peopleHiddenCards: "search" }).peopleHiddenCards).toBeUndefined()
  })

  it("rejects an empty key or too many cards", () => {
    expect(v.safeParse(PreferencesPatchSchema, { peopleHiddenCards: [""] }).success).toBe(false)
    const tooMany = Array.from({ length: DASHBOARD_ORDER_MAX + 1 }, (_, i) => `card-${i}`)
    expect(v.safeParse(PreferencesPatchSchema, { peopleHiddenCards: tooMany }).success).toBe(false)
  })
})
