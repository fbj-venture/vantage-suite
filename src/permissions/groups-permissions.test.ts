import { describe, expect, it } from "vite-plus/test"

import { defineGroupsPermissions } from "./groups-permissions"

describe("defineGroupsPermissions", () => {
  it("allows nothing without levels", () => {
    for (const levels of [null, undefined, []]) {
      const ability = defineGroupsPermissions(levels)
      expect(ability.can("viewer", "Groups")).toBe(false)
      expect(ability.can("manage", "Groups")).toBe(false)
    }
  })

  it("gives viewer only the viewer action", () => {
    const ability = defineGroupsPermissions(["viewer"])
    expect(ability.can("viewer", "Groups")).toBe(true)
    expect(ability.can("manage", "Groups")).toBe(false)
  })

  it("lets all do everything", () => {
    const ability = defineGroupsPermissions(["all"])
    expect(ability.can("viewer", "Groups")).toBe(true)
    expect(ability.can("manage", "Groups")).toBe(true)
  })

  it("ignores unknown levels", () => {
    const ability = defineGroupsPermissions(["bogus"])
    expect(ability.can("viewer", "Groups")).toBe(false)
  })
})
