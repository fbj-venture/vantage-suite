import { describe, expect, it } from "vite-plus/test"

import { auditName } from "./audit-name"

describe("auditName", () => {
  it("is the user's own name", () => {
    expect(auditName("Ann Smith", null)).toBe("Ann Smith")
  })

  it("names the admin too while impersonating", () => {
    expect(auditName("Ann Smith", "Bo Admin")).toBe("Ann Smith (via Bo Admin)")
  })
})
