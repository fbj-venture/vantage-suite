import { describe, expect, it } from "vite-plus/test"

import { allowedApps } from "./allowed-apps"
import { soleApp } from "./sole-app"

const sole = (role: string | null, permissions: Parameters<typeof allowedApps>[1]) =>
  soleApp(allowedApps(role, permissions), permissions)

describe("soleApp", () => {
  it.each([
    ["people", "/people"],
    ["serving", "/serving"],
    ["groups", "/groups"],
    ["shepherding", "/shepherding"],
    ["calendar", "/calendar"],
  ])("sends a user with only %s there", (app, path) => {
    expect(sole(null, { [app]: ["viewer"] })).toBe(path)
  })

  it("sends an admin with no other app to Admin", () => {
    expect(sole("admin", {})).toBe("/admin")
  })

  it("stays on the dashboard when there is a choice", () => {
    expect(sole(null, { people: ["viewer"], serving: ["viewer"] })).toBeNull()
    expect(sole("admin", { people: ["all"] })).toBeNull()
  })

  it("stays on the dashboard with no access", () => {
    expect(sole(null, {})).toBeNull()
  })

  // The app would send them straight back, round and round.
  it.each([{ serving: ["scheduler"] }, { people: ["editor"] }])(
    "stays on the dashboard when the only app would turn them away: %j",
    (permissions) => {
      expect(sole(null, permissions)).toBeNull()
    },
  )
})
