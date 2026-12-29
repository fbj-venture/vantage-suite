import { describe, expect, it } from "vite-plus/test"

import {
  comparePeople,
  listName,
  matchesList,
  parseListSearch,
  type ListedPerson,
  type ListSearch,
} from "./people-list"

const make = (over: Partial<ListedPerson> & { id: string }): ListedPerson => ({
  firstName: null,
  nickname: null,
  middleName: null,
  lastName: null,
  isChild: false,
  isActive: true,
  isAttendee: true,
  phone: null,
  email: null,
  photoThumbnail: null,
  households: [],
  ...over,
})

const people = [
  make({
    id: "ann",
    firstName: "Ann",
    lastName: "Smith",
    phone: "+27823938947",
    email: "ann@example.com",
    households: ["Smith household", "Dlamini home"],
  }),
  make({ id: "bob", firstName: "Robert", nickname: "Bob", lastName: "Adams" }),
  make({ id: "cy", firstName: "Cy", lastName: "Adams", isActive: false }),
  make({ id: "di", firstName: "Di", lastName: "Brown", isAttendee: false }),
  make({ id: "eve", firstName: "Eve" }),
]

const ids = (search: ListSearch) =>
  people
    .filter((p) => matchesList(p, search))
    .sort((a, b) => comparePeople(a, b))
    .map((p) => p.id)

describe("matchesList and comparePeople", () => {
  it("starts with active attendees, by surname, those without one last", () => {
    expect(ids({})).toEqual(["bob", "ann", "eve"])
  })

  it("filters by active and by attendance, each with an All", () => {
    expect(ids({ active: "inactive" })).toEqual(["cy"])
    expect(ids({ attendance: "non-attendees" })).toEqual(["di"])
    expect(ids({ active: "all", attendance: "all" })).toEqual(["bob", "cy", "di", "ann", "eve"])
  })

  it.each([
    ["a name", "SMI"],
    ["a nickname", "bob"],
    ["a first name behind a nickname", "robert"],
  ])("finds %s", (_, q) => {
    expect(ids({ q })).toHaveLength(1)
  })

  it.each(["dlamini", "ann@exa", "+27823", "082 393", "0823938947", "ann dlamini"])(
    "finds someone by %s",
    (q) => {
      expect(ids({ q })).toEqual(["ann"])
    },
  )

  it("needs every word to match", () => {
    expect(ids({ q: "ann adams" })).toEqual([])
  })
})

describe("parseListSearch", () => {
  it("leaves out defaults and anything not understood", () => {
    expect(
      parseListSearch({ q: "  ", active: "active", attendance: "x", dir: "asc", page: 1, z: 1 }),
    ).toEqual({})
  })

  it("keeps the rest", () => {
    const search = { q: "smith", active: "all", attendance: "non-attendees", dir: "desc", page: 3 }
    expect(parseListSearch(search)).toEqual(search)
  })

  it("reads a number typed as a search as text", () => {
    expect(parseListSearch({ q: 82 })).toEqual({ q: "82" })
  })
})

describe("listName", () => {
  const bob = make({ id: "b", firstName: "Robert", nickname: "Bob", lastName: "Adams" })

  it.each([
    [undefined, "Bob Adams"],
    ["full", 'Robert "Bob" Adams'],
    ["last-first", "Adams, Robert"],
  ] as const)("shows a name as %s", (as, shown) => {
    expect(listName(bob, as)).toBe(shown)
  })

  it("copes with missing parts, and a nickname that is the first name", () => {
    const eve = make({ id: "e", firstName: "Eve", nickname: "Eve" })
    expect(listName(eve, "full")).toBe("Eve")
    expect(listName(eve, "last-first")).toBe("Eve")
    const dee = make({ id: "d", nickname: "Dee", lastName: "Ray" })
    expect(listName(dee, "full")).toBe("Dee Ray")
    expect(listName(dee, "last-first")).toBe("Ray, Dee")
    expect(listName(make({ id: "n" }), "last-first")).toBe("Unnamed")
  })

  it("orders by the given name that is shown first", () => {
    const cy = make({ id: "c", firstName: "Cy", lastName: "Adams" })
    expect(comparePeople(bob, cy)).toBeLessThan(0)
    expect(comparePeople(bob, cy, "last-first")).toBeGreaterThan(0)
  })
})

describe("sorting by first name", () => {
  const amy = make({ id: "amy", firstName: "Amy", lastName: "Zulu" })
  const bob = make({ id: "bob", firstName: "Robert", nickname: "Bob", lastName: "Adams" })
  const cy = make({ id: "cy", firstName: "Cy" })
  const amyB = make({ id: "amyB", firstName: "Amy", lastName: "Botha" })
  const sorted = (style?: "full") =>
    [cy, bob, amy, amyB].sort((a, b) => comparePeople(a, b, style, "given")).map((p) => p.id)

  it("uses the given name that is shown, then the surname", () => {
    expect(sorted()).toEqual(["amyB", "amy", "bob", "cy"])
    expect(sorted("full")).toEqual(["amyB", "amy", "cy", "bob"])
  })

  it("is kept in the address; surname is usual", () => {
    expect(parseListSearch({ sort: "given" })).toEqual({ sort: "given" })
    expect(parseListSearch({ sort: "surname" })).toEqual({})
  })
})

describe("sorting by surname with households", () => {
  const at = (id: string, firstName: string, household?: string, householdId = household) =>
    make({
      id,
      firstName,
      lastName: "Smith",
      households: household ? [household] : [],
      householdId,
    })
  const order = (...list: ReturnType<typeof at>[]) =>
    list.sort((a, b) => comparePeople(a, b)).map((p) => p.id)

  it("keeps a household together, those without one last", () => {
    expect(
      order(
        at("zoe", "Zoe", "North"),
        at("al", "Al"),
        at("bo", "Bo", "South"),
        at("yan", "Yan", "North"),
      ),
    ).toEqual(["yan", "zoe", "bo", "al"])
  })

  it("does not mix two households of the same name", () => {
    expect(
      order(
        at("a", "Ann", "Smith home", "1"),
        at("b", "Bea", "Smith home", "2"),
        at("c", "Cal", "Smith home", "1"),
      ),
    ).toEqual(["a", "c", "b"])
  })

  it("is not used when sorting by first name", () => {
    const list = [at("zed", "Zed", "North"), at("amy", "Amy", "South")]
    expect(list.sort((a, b) => comparePeople(a, b, undefined, "given")).map((p) => p.id)).toEqual([
      "amy",
      "zed",
    ])
  })
})
