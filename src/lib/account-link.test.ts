import { describe, expect, it } from "vite-plus/test"

import { banDecision, banReasonForChange, canHaveAccount, prefillFromPerson } from "./account-link"

const member = { isActive: true, isAttendee: true, isChild: false }

describe("canHaveAccount", () => {
  it("is an active adult attendee", () => {
    expect(canHaveAccount(member)).toBe(true)
    expect(canHaveAccount({ ...member, isActive: false })).toBe(false)
    expect(canHaveAccount({ ...member, isAttendee: false })).toBe(false)
    expect(canHaveAccount({ ...member, isChild: true })).toBe(false)
  })
})

describe("banReasonForChange", () => {
  it("gives a reason when the person stops being active or an attendee", () => {
    expect(banReasonForChange(member, { ...member, isActive: false })).toBe(
      "Marked inactive in People",
    )
    expect(banReasonForChange(member, { ...member, isAttendee: false })).toBe(
      "No longer an attendee in People",
    )
    expect(banReasonForChange(member, { ...member, isActive: false, isAttendee: false })).toBe(
      "Marked inactive in People",
    )
  })

  it("only reacts to the change, not to a person who was already out", () => {
    const gone = { ...member, isActive: false }
    expect(banReasonForChange(gone, gone)).toBeNull()
    expect(banReasonForChange(gone, { ...gone, isAttendee: false })).toBeNull()
    expect(banReasonForChange(gone, member)).toBeNull()
    expect(banReasonForChange(member, member)).toBeNull()
  })
})

describe("banDecision", () => {
  const account = { id: "u1", role: "user", banned: false }
  const admin = { ...account, role: "admin" }

  it("bans an ordinary account", () => {
    expect(banDecision(account, "other", 1)).toBe("ban")
  })

  it("leaves an already banned account and its reason alone", () => {
    expect(banDecision({ ...account, banned: true }, "other", 1)).toBe("already-banned")
  })

  it("never bans the person doing the change", () => {
    expect(banDecision(account, "u1", 2)).toBe("own-account")
  })

  it("never bans the last active admin", () => {
    expect(banDecision(admin, "other", 1)).toBe("last-admin")
    expect(banDecision(admin, null, 1)).toBe("last-admin")
    expect(banDecision(admin, "other", 2)).toBe("ban")
  })
})

describe("prefillFromPerson", () => {
  const person = { firstName: "Robert", nickname: "Bob", lastName: "Jones", email: "b@x.org" }

  it("uses the short name and default email", () => {
    expect(prefillFromPerson(person)).toEqual({ name: "Bob Jones", email: "b@x.org" })
  })

  it("leaves missing values blank", () => {
    expect(
      prefillFromPerson({ firstName: null, nickname: null, lastName: null, email: null }),
    ).toEqual({ name: "", email: "" })
  })
})
