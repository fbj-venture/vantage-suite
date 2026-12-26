import { describe, expect, it } from "vite-plus/test"

import { canManageSeries, defineServingPermissions } from "./serving-permissions"

describe("defineServingPermissions", () => {
  it("allows nothing without levels", () => {
    for (const levels of [null, undefined, []]) {
      const ability = defineServingPermissions(levels)
      expect(ability.can("viewer", "Serving")).toBe(false)
      expect(ability.can("scheduler", "Serving")).toBe(false)
      expect(ability.can("manage", "Serving")).toBe(false)
    }
  })

  it("gives viewer only the viewer action", () => {
    const ability = defineServingPermissions(["viewer"])
    expect(ability.can("viewer", "Serving")).toBe(true)
    expect(ability.can("scheduler", "Serving")).toBe(false)
    expect(ability.can("manage", "Serving")).toBe(false)
  })

  it("gives scheduler only the scheduler action", () => {
    const ability = defineServingPermissions(["scheduler"])
    expect(ability.can("viewer", "Serving")).toBe(false)
    expect(ability.can("scheduler", "Serving")).toBe(true)
    expect(ability.can("manage", "Serving")).toBe(false)
  })

  it("lets all do everything", () => {
    const ability = defineServingPermissions(["all"])
    expect(ability.can("viewer", "Serving")).toBe(true)
    expect(ability.can("scheduler", "Serving")).toBe(true)
    expect(ability.can("manage", "Serving")).toBe(true)
  })

  it("ignores unknown levels", () => {
    const ability = defineServingPermissions(["bogus"])
    expect(ability.can("viewer", "Serving")).toBe(false)
  })
})

describe("canManageSeries", () => {
  it.each([
    { levels: null, manage: false },
    { levels: ["viewer"], manage: false },
    { levels: ["scheduler"], manage: false },
    { levels: ["viewer", "scheduler"], manage: false },
    { levels: ["all"], manage: true },
  ])("is $manage for $levels", ({ levels, manage }) => {
    expect(canManageSeries(defineServingPermissions(levels))).toBe(manage)
  })
})
