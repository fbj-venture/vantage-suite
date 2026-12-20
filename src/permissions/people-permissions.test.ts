import { describe, expect, it } from "vite-plus/test"

import { definePeoplePermissions } from "./people-permissions"

describe("definePeoplePermissions", () => {
  it("allows nothing without levels", () => {
    for (const levels of [null, undefined, []]) {
      const ability = definePeoplePermissions(levels)
      expect(ability.can("viewer", "People")).toBe(false)
      expect(ability.can("editor", "People")).toBe(false)
      expect(ability.can("manage", "People")).toBe(false)
    }
  })

  it("lets a viewer read, and nothing else", () => {
    const ability = definePeoplePermissions(["viewer"])
    expect(ability.can("viewer", "People")).toBe(true)
    expect(ability.can("editor", "People")).toBe(false)
    expect(ability.can("manage", "People")).toBe(false)
  })

  it("keeps editor separate from viewer", () => {
    const ability = definePeoplePermissions(["editor"])
    expect(ability.can("editor", "People")).toBe(true)
    expect(ability.can("viewer", "People")).toBe(false)
  })

  it("lets all do everything", () => {
    const ability = definePeoplePermissions(["all"])
    expect(ability.can("viewer", "People")).toBe(true)
    expect(ability.can("editor", "People")).toBe(true)
    expect(ability.can("manage", "People")).toBe(true)
  })

  it("combines levels and ignores unknown ones", () => {
    const ability = definePeoplePermissions(["viewer", "editor", "bogus"])
    expect(ability.can("viewer", "People")).toBe(true)
    expect(ability.can("editor", "People")).toBe(true)
    expect(ability.can("manage", "People")).toBe(false)
  })
})
