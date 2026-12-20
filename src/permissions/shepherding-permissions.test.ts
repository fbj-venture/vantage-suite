import { describe, expect, it } from "vite-plus/test"

import { defineShepherdingPermissions } from "./shepherding-permissions"

describe("defineShepherdingPermissions", () => {
  it("allows nothing without levels", () => {
    for (const levels of [null, undefined, []]) {
      const ability = defineShepherdingPermissions(levels)
      expect(ability.can("viewer", "Shepherding")).toBe(false)
      expect(ability.can("manage", "Shepherding")).toBe(false)
    }
  })

  it("gives viewer only the viewer action", () => {
    const ability = defineShepherdingPermissions(["viewer"])
    expect(ability.can("viewer", "Shepherding")).toBe(true)
    expect(ability.can("manage", "Shepherding")).toBe(false)
  })

  it("lets all do everything", () => {
    const ability = defineShepherdingPermissions(["all"])
    expect(ability.can("viewer", "Shepherding")).toBe(true)
    expect(ability.can("manage", "Shepherding")).toBe(true)
  })

  it("ignores unknown levels", () => {
    const ability = defineShepherdingPermissions(["bogus"])
    expect(ability.can("viewer", "Shepherding")).toBe(false)
  })
})
