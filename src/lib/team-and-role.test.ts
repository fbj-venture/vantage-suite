import { describe, expect, it } from "vite-plus/test"

import { DEFAULT_ROLE_NAME, teamAndRole } from "./template-rules"

describe("teamAndRole", () => {
  it("leaves out the Default role", () => {
    expect(teamAndRole("Band", "Drums")).toBe("Band, Drums")
    expect(teamAndRole("Welcome", DEFAULT_ROLE_NAME)).toBe("Welcome")
  })
})
