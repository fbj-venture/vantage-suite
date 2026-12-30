import { describe, expect, it } from "vite-plus/test"

import { linkRefusal } from "./account-link"

const ok = {
  isActive: true,
  isAttendee: true,
  isChild: false,
  linkedUserId: null,
  emailUserId: null,
}

describe("linkRefusal", () => {
  it("allows an active adult attendee nobody has", () => {
    expect(linkRefusal(ok, "me")).toBeNull()
  })

  it("allows a person whose email is this account's", () => {
    expect(linkRefusal({ ...ok, emailUserId: "me" }, "me")).toBeNull()
  })

  it.each([
    { isActive: false },
    { isAttendee: false },
    { isChild: true },
    { linkedUserId: "other" },
    { emailUserId: "other" },
  ])("refuses %o", (change) => {
    expect(linkRefusal({ ...ok, ...change }, "me")).not.toBeNull()
  })
})
