import { describe, expect, it } from "vite-plus/test"

import { allowedApps, NO_APPS } from "./allowed-apps"

describe("allowedApps", () => {
  it("gives a user with no permissions access to nothing", () => {
    expect(allowedApps("user", {})).toEqual(NO_APPS)
  })

  it("treats NULL and empty lists as no access", () => {
    const result = allowedApps("user", { people: null, serving: [], groups: undefined })
    expect(result).toEqual(NO_APPS)
  })

  it("opens an app when its list holds at least one level", () => {
    const result = allowedApps("user", { people: ["viewer"], serving: ["viewer", "scheduler"] })
    expect(result).toEqual({
      admin: false,
      people: true,
      serving: true,
      groups: false,
      shepherding: false,
      calendar: false,
      none: false,
    })
  })

  it("maps each app independently", () => {
    for (const app of ["people", "serving", "groups", "shepherding", "calendar"] as const) {
      const result = allowedApps("user", { [app]: ["viewer"] })
      expect(result[app]).toBe(true)
      expect(result.none).toBe(false)
      const others = (["people", "serving", "groups", "shepherding", "calendar"] as const).filter(
        (other) => other !== app,
      )
      for (const other of others) expect(result[other]).toBe(false)
    }
  })

  it("takes admin from the role alone, not from permissions", () => {
    const result = allowedApps("admin", {})
    expect(result.admin).toBe(true)
    expect(result.people).toBe(false)
    expect(result.none).toBe(false)
  })

  it("gives an admin only the apps their levels open, like anyone else", () => {
    const result = allowedApps("admin", { serving: ["scheduler"] })
    expect(result).toEqual({
      admin: true,
      people: false,
      serving: true,
      groups: false,
      shepherding: false,
      calendar: false,
      none: false,
    })
  })

  it("does not make a non-admin an admin", () => {
    expect(allowedApps(null, { people: ["all"] }).admin).toBe(false)
    expect(allowedApps(undefined, {}).admin).toBe(false)
  })

  it("is none only when there is neither admin nor any app", () => {
    expect(allowedApps("user", { calendar: ["viewer"] }).none).toBe(false)
    expect(allowedApps("admin", {}).none).toBe(false)
    expect(allowedApps("user", {}).none).toBe(true)
  })
})
