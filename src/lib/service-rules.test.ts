import { describe, expect, it } from "vite-plus/test"

import {
  clashWarnings,
  isPastService,
  matchingPeople,
  mayChangeService,
  neighbours,
  sastDay,
  sastTime,
} from "./service-rules"

const at = (date: string, time: string) => new Date(`${date}T${time}:00+02:00`)

describe("isPastService", () => {
  it("is past from the day after it happens, on a South African clock", () => {
    const startsAt = at("2026-05-03", "09:00")
    expect(isPastService(startsAt, at("2026-05-03", "23:59"))).toBe(false)
    expect(isPastService(startsAt, at("2026-05-04", "00:00"))).toBe(true)
    expect(isPastService(startsAt, at("2026-05-02", "09:00"))).toBe(false)
  })
})

describe("sastTime", () => {
  it("is the South African time of day", () => {
    expect(sastTime(new Date("2026-05-03T07:05:00Z"))).toBe("09:05")
  })
})

describe("sastDay", () => {
  it("runs from midnight to midnight in South Africa", () => {
    expect(sastDay(at("2026-05-03", "00:30"))).toEqual({
      from: at("2026-05-03", "00:00"),
      to: at("2026-05-04", "00:00"),
    })
  })
})

describe("clashWarnings", () => {
  const person = (id: string, personId: string) => ({ id, personId })
  const teams = [
    {
      name: "Band",
      roles: [
        { name: "Drums", people: [person("a", "sam")] },
        { name: "Vocals", people: [person("b", "sam"), person("c", "lee")] },
      ],
    },
    { name: "Welcome", roles: [{ name: "Default", people: [person("d", "lee")] }] },
  ]

  it("says nothing for someone serving once", () => {
    expect(clashWarnings(teams, "kim", "z", {})).toEqual([])
  })

  it("names their other roles in this service", () => {
    expect(clashWarnings(teams, "sam", "a", {})).toEqual(["Also Vocals in Band"])
  })

  it("names only the team for a team's one Default role", () => {
    expect(clashWarnings(teams, "lee", "c", {})).toEqual(["Also in Welcome"])
  })

  it("names other services that day", () => {
    expect(clashWarnings(teams, "kim", "z", { kim: ["Evening", "Youth"] })).toEqual([
      "Also serving in Evening that day",
      "Also serving in Youth that day",
    ])
  })
})

describe("matchingPeople", () => {
  const people = [{ name: "Sam Smith" }, { name: "Lee Jones" }]

  it("keeps everyone for a blank search", () => {
    expect(matchingPeople(people, " ")).toEqual(people)
  })

  it("finds every word in the name, ignoring case", () => {
    expect(matchingPeople(people, "smi SA")).toEqual([people[0]])
    expect(matchingPeople(people, "sam jones")).toEqual([])
  })
})

describe("clashWarnings after acceptance", () => {
  const person = (id: string) => ({ id, personId: "sam" })
  const teams = [
    {
      name: "Band",
      roles: [
        { name: "Drums", people: [person("a")] },
        { name: "Vocals", people: [person("b")] },
      ],
    },
  ]
  const away = { sam: ["Youth"] }

  it("drops the other roles here once every one is accepted, keeping other services", () => {
    const both = { a: "accepted", b: "accepted" }
    expect(clashWarnings(teams, "sam", "a", away, both)).toEqual(["Also serving in Youth that day"])
  })

  it("still warns while any of them is not accepted", () => {
    expect(clashWarnings(teams, "sam", "a", {}, { a: "accepted", b: "waiting" })).toEqual([
      "Also Vocals in Band",
    ])
  })
})

describe("mayChangeService", () => {
  const now = new Date("2026-12-29T10:00:00+02:00")
  const yesterday = new Date("2026-12-28T23:00:00+02:00")
  const earlierToday = new Date("2026-12-29T07:00:00+02:00")
  const later = new Date("2027-01-03T09:00:00+02:00")
  const editor = { edit: true, schedule: false }
  const scheduler = { edit: true, schedule: true }

  it("lets an editor change today's and future services, not past ones", () => {
    expect(mayChangeService(later, now, editor)).toBe(true)
    expect(mayChangeService(earlierToday, now, editor)).toBe(true)
    expect(mayChangeService(yesterday, now, editor)).toBe(false)
  })

  it("lets a scheduler change a past service", () => {
    expect(mayChangeService(yesterday, now, scheduler)).toBe(true)
  })

  it("gives nothing to someone who cannot edit", () => {
    expect(mayChangeService(later, now, { edit: false, schedule: false })).toBe(false)
  })
})

describe("neighbours", () => {
  const list = [{ id: "a" }, { id: "b" }, { id: "c" }]

  it("gives the services either side, in the order given", () => {
    expect(neighbours(list, "b")).toEqual({ previous: { id: "a" }, next: { id: "c" } })
  })

  it("has nothing before the first or after the last", () => {
    expect(neighbours(list, "a").previous).toBeNull()
    expect(neighbours(list, "c").next).toBeNull()
  })

  it("has neither for a service not in the list", () => {
    expect(neighbours(list, "x")).toEqual({ previous: null, next: null })
  })
})
