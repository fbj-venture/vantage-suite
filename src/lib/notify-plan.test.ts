import { describe, expect, it } from "vite-plus/test"

import {
  chosenEmails,
  planNotifications,
  type Member,
  type PlanInput,
  type Told,
} from "./notify-plan"

const adult = (id: string, extra: Partial<Member> = {}): Member => ({
  id,
  name: id,
  email: `${id}@x.org`,
  isChild: false,
  isActive: true,
  isAttendee: true,
  accountEmail: null,
  banned: false,
  ...extra,
})
const startsAt = new Date("2031-01-05T07:00:00Z")
const role = (personId: string, team = "Band", name = "Drums") => ({ personId, team, role: name })
const input = (over: Partial<PlanInput>): PlanInput => ({
  startsAt,
  roster: [],
  people: [],
  households: [],
  told: [],
  accountEmails: [],
  ...over,
})

describe("planNotifications", () => {
  it("makes one email per person with all their roles, and an account for them", () => {
    const plan = planNotifications(
      input({ roster: [role("sam"), role("sam", "Welcome", "Door")], people: [adult("sam")] }),
    )
    expect(plan.unreachable).toEqual([])
    expect(plan.emails).toMatchObject([{ to: "sam@x.org", recipientId: "sam", account: "create" }])
    expect(plan.emails[0].lines.map((l) => [l.name, l.team, l.role, l.why])).toEqual([
      ["sam", "Band", "Drums", "new"],
      ["sam", "Welcome", "Door", "new"],
    ])
  })

  it("leaves out people already told, and lists everything when something is new", () => {
    const told: Told[] = [{ recipientId: "sam", ...role("sam"), startsAt }]
    const roster = [role("sam")]
    expect(planNotifications(input({ roster, told, people: [adult("sam")] })).emails).toEqual([])
    const more = planNotifications(
      input({ roster: [...roster, role("sam", "Tech")], told, people: [adult("sam")] }),
    )
    expect(more.emails[0].lines.map((l) => l.why)).toEqual([null, "new"])
  })

  it("tells people again when the time has moved", () => {
    const told: Told[] = [{ recipientId: "sam", ...role("sam"), startsAt: new Date(0) }]
    const plan = planNotifications(input({ roster: [role("sam")], told, people: [adult("sam")] }))
    expect(plan.emails[0].lines[0].why).toBe("moved")
  })

  it("sends a child's roles to the primary contact, with the parent's own", () => {
    const people = [adult("mum"), adult("dad"), adult("kid", { isChild: true, email: null })]
    const households = [{ childId: "kid", primaryId: "dad", adultIds: ["mum", "dad"] }]
    const plan = planNotifications(
      input({ roster: [role("kid"), role("dad", "Tech")], people, households }),
    )
    expect(plan.emails).toHaveLength(1)
    expect(plan.emails[0]).toMatchObject({ recipientId: "dad" })
    expect(plan.emails[0].lines.map((l) => l.name)).toEqual(["kid", "dad"])
  })

  it("falls back to another adult with an address, else says who cannot be reached", () => {
    const people = [adult("mum"), adult("dad", { email: null }), adult("kid", { isChild: true })]
    const households = [{ childId: "kid", primaryId: "dad", adultIds: ["dad", "mum"] }]
    expect(
      planNotifications(input({ roster: [role("kid")], people, households })).emails[0].to,
    ).toBe("mum@x.org")
    const none = planNotifications(input({ roster: [role("kid")], people }))
    expect(none.emails).toEqual([])
    expect(none.unreachable).toMatchObject([{ name: "kid" }])
    const silent = planNotifications(
      input({ roster: [role("sam")], people: [adult("sam", { email: null })] }),
    )
    expect(silent.unreachable).toMatchObject([{ name: "sam" }])
  })

  it("chooses whether there is a link, and an account to make", () => {
    const one = (person: Member, accountEmails: string[] = []) =>
      planNotifications(input({ roster: [role(person.id)], people: [person], accountEmails }))
        .emails[0]
    expect(one(adult("a", { accountEmail: "own@x.org" }))).toMatchObject({
      to: "own@x.org",
      account: "has",
    })
    expect(one(adult("a", { isAttendee: false })).account).toBe("none")
    expect(one(adult("a", { accountEmail: "o@x.org", banned: true })).account).toBe("none")
    expect(one(adult("a"), ["A@X.ORG"]).account).toBe("taken")
  })

  it("makes only one account for an address two people share", () => {
    const people = [adult("a", { email: "us@x.org" }), adult("b", { email: "us@x.org" })]
    const plan = planNotifications(input({ roster: [role("a"), role("b")], people }))
    expect(plan.emails.map((e) => e.account)).toEqual(["create", "taken"])
  })
})

describe("chosenEmails", () => {
  const emails = [{ recipientId: "a" }, { recipientId: "b" }]
  it("keeps only the recipients chosen, or all when none are named", () => {
    expect(chosenEmails(emails, ["b", "gone"])).toEqual([{ recipientId: "b" }])
    expect(chosenEmails(emails, [])).toEqual([])
    expect(chosenEmails(emails)).toEqual(emails)
  })
})

describe("sending again", () => {
  it("plans only the email covering that person, with nothing marked as new", () => {
    const told: Told[] = [
      { recipientId: "sam", ...role("sam"), startsAt },
      { recipientId: "jo", ...role("jo"), startsAt },
    ]
    const plan = planNotifications(
      input({
        roster: [role("sam"), role("jo")],
        told,
        people: [adult("sam"), adult("jo")],
        again: "jo",
      }),
    )
    expect(plan.emails).toMatchObject([{ recipientId: "jo", lines: [{ why: null }] }])
  })
})

describe("a role already answered", () => {
  it("is not a reason to email anyone", () => {
    const roster = [{ ...role("sam"), answered: true }]
    expect(planNotifications(input({ roster, people: [adult("sam")] })).emails).toEqual([])
  })
})

describe("unavailable people", () => {
  const people = [adult("sam"), adult("jo")]
  const roster = [role("sam"), role("jo", "Tech")]

  it("are not emailed, or listed as unreachable", () => {
    const plan = planNotifications(input({ roster, people, unavailable: ["sam"] }))
    expect(plan.emails.map((email) => email.recipientId)).toEqual(["jo"])
    const unreachable = planNotifications(
      input({ roster, people: [adult("sam", { email: null })], unavailable: ["sam"] }),
    )
    expect(unreachable.unreachable).toEqual([])
  })

  it("are not sent to again", () => {
    const plan = planNotifications(input({ roster, people, unavailable: ["sam"], again: "sam" }))
    expect(plan.emails).toEqual([])
  })
})
