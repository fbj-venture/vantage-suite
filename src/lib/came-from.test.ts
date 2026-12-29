import { describe, expect, it } from "vite-plus/test"

import { backTo, fromList, parseCameFrom } from "./came-from"

const userId = "0190a000-0000-7000-8000-000000000001"

describe("parseCameFrom", () => {
  it("keeps where the user came from, with what is needed to return there", () => {
    expect(parseCameFrom({ from: "dashboard" })).toEqual({ from: "dashboard" })
    expect(parseCameFrom({ from: "list", list: { q: "smith", page: 2 } })).toEqual({
      from: "list",
      list: { q: "smith", page: 2 },
    })
    expect(parseCameFrom({ from: "admin", user: userId })).toEqual({ from: "admin", user: userId })
  })

  it("drops what it does not understand", () => {
    expect(parseCameFrom({ from: "elsewhere" })).toEqual({})
    expect(parseCameFrom({ from: "admin", user: "../x" })).toEqual({ from: "admin" })
    expect(parseCameFrom({ from: "list", list: "nonsense" })).toEqual({ from: "list", list: {} })
    expect(parseCameFrom({ from: "dashboard", list: { q: "a" } })).toEqual({ from: "dashboard" })
  })
})

describe("fromList", () => {
  it("remembers the list's settings", () => {
    expect(fromList({ q: "smith", active: "all", x: 1 })).toEqual({
      from: "list",
      list: { q: "smith", active: "all" },
    })
  })
})

describe("backTo", () => {
  it("returns to the list as it was", () => {
    expect(backTo({ from: "list", list: { page: 3 } })).toEqual({
      label: "Back to the list",
      to: "/people/list",
      search: { page: 3 },
    })
  })

  it("returns to the admin user, or Admin without one", () => {
    expect(backTo({ from: "admin", user: userId })).toMatchObject({
      to: "/admin/users/$userId",
      params: { userId },
    })
    expect(backTo({ from: "admin" })).toMatchObject({ to: "/admin" })
  })

  it("goes to the People dashboard otherwise", () => {
    for (const search of [{}, { from: "dashboard" as const }]) {
      expect(backTo(search)).toEqual({ label: "Back to the dashboard", to: "/people" })
    }
  })
})

describe("households", () => {
  const person = "0190a000-0000-7000-8000-000000000002"
  const household = "0190a000-0000-7000-8000-000000000003"
  const list = { from: "list" as const, list: {} }

  it("returns from a person to the household, which still knows its own way back", () => {
    const search = parseCameFrom({ from: "household", household, via: list })
    expect(backTo(search)).toEqual({
      label: "Back to the household",
      to: "/people/households/$householdId/edit",
      params: { householdId: household },
      search: list,
    })
  })

  it("returns from a household to the person", () => {
    expect(backTo(parseCameFrom({ from: "person", person }))).toMatchObject({
      to: "/people/$personId",
      params: { personId: person },
      search: {},
    })
  })

  it("remembers only so far back, so the address cannot keep growing", () => {
    const step = (via: unknown) => ({ from: "household", household, via })
    expect(JSON.stringify(parseCameFrom(step(step(step(step(list))))))).not.toContain("list")
  })

  it("goes to the dashboard without a usable id", () => {
    expect(parseCameFrom({ from: "household", household: "x" })).toEqual({})
  })
})
