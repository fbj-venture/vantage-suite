import { describe, expect, it } from "vite-plus/test"

import { defineCalendarPermissions } from "./calendar-permissions"

describe("defineCalendarPermissions", () => {
  it("allows nothing without levels", () => {
    for (const levels of [null, undefined, []]) {
      const ability = defineCalendarPermissions(levels)
      expect(ability.can("viewer", "Calendar")).toBe(false)
      expect(ability.can("manage", "Calendar")).toBe(false)
    }
  })

  it("gives viewer only the viewer action", () => {
    const ability = defineCalendarPermissions(["viewer"])
    expect(ability.can("viewer", "Calendar")).toBe(true)
    expect(ability.can("manage", "Calendar")).toBe(false)
  })

  it("lets all do everything", () => {
    const ability = defineCalendarPermissions(["all"])
    expect(ability.can("viewer", "Calendar")).toBe(true)
    expect(ability.can("manage", "Calendar")).toBe(true)
  })

  it("ignores unknown levels", () => {
    const ability = defineCalendarPermissions(["bogus"])
    expect(ability.can("viewer", "Calendar")).toBe(false)
  })
})
