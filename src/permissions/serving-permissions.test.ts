import { describe, expect, it } from "vite-plus/test"

import {
  canEditServices,
  canEditTemplates,
  canManageSeries,
  canSchedule,
  defineServingPermissions,
} from "./serving-permissions"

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
    { levels: ["editor"], manage: false },
    { levels: ["viewer", "editor"], manage: false },
    { levels: ["scheduler"], manage: true },
    { levels: ["viewer", "scheduler"], manage: true },
    { levels: ["all"], manage: true },
  ])("is $manage for $levels", ({ levels, manage }) => {
    expect(canManageSeries(defineServingPermissions(levels))).toBe(manage)
  })
})

describe("template-editor", () => {
  it("is a level of its own: it edits templates, and does not include viewer or scheduler", () => {
    const ability = defineServingPermissions(["template-editor"])
    expect(canEditTemplates(ability)).toBe(true)
    expect(ability.can("viewer", "Serving")).toBe(false)
    expect(ability.can("scheduler", "Serving")).toBe(false)
    expect(canManageSeries(ability)).toBe(false)
  })

  it.each([
    { levels: null, edit: false },
    { levels: ["viewer"], edit: false },
    { levels: ["scheduler"], edit: false },
    { levels: ["all"], edit: true },
  ])("templates can be edited: $edit for $levels", ({ levels, edit }) => {
    expect(canEditTemplates(defineServingPermissions(levels))).toBe(edit)
  })
})

describe("canSchedule", () => {
  it.each([
    { levels: ["viewer"], allowed: false },
    { levels: ["template-editor"], allowed: false },
    { levels: ["scheduler"], allowed: true },
    { levels: ["all"], allowed: true },
  ])("is $allowed for $levels", ({ levels, allowed }) => {
    expect(canSchedule(defineServingPermissions(levels))).toBe(allowed)
  })
})

describe("editor and scheduler", () => {
  it.each([
    { levels: null, edit: false, schedule: false },
    { levels: ["viewer"], edit: false, schedule: false },
    { levels: ["template-editor"], edit: false, schedule: false },
    { levels: ["editor"], edit: true, schedule: false },
    { levels: ["scheduler"], edit: true, schedule: true },
    { levels: ["all"], edit: true, schedule: true },
  ])("$levels edits services: $edit, creates them: $schedule", ({ levels, edit, schedule }) => {
    const ability = defineServingPermissions(levels)
    expect(canEditServices(ability)).toBe(edit)
    expect(canSchedule(ability)).toBe(schedule)
    expect(canManageSeries(ability)).toBe(schedule)
  })

  it("editor does not include viewer", () => {
    expect(defineServingPermissions(["editor"]).can("viewer", "Serving")).toBe(false)
  })
})
