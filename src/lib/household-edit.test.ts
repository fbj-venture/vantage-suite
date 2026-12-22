import * as v from "valibot"
import { describe, expect, it } from "vite-plus/test"

import {
  diffMemberships,
  joinHousehold,
  leaveHousehold,
  MoveHouseholdSchema,
  moveMembership,
  normaliseMain,
  setMainHousehold,
  type Membership,
} from "./household-edit"

const A = "00000000-0000-4000-8000-00000000000a"
const B = "00000000-0000-4000-8000-00000000000b"
const C = "00000000-0000-4000-8000-00000000000c"
const m = (householdId: string, isMain = false): Membership => ({ householdId, isMain })

describe("normaliseMain", () => {
  it("has no main when there are no households", () => {
    expect(normaliseMain([])).toEqual([])
  })
  it("makes the first household main when none is", () => {
    expect(normaliseMain([m(A), m(B)])).toEqual([m(A, true), m(B)])
  })
  it("keeps only the first main when several are marked", () => {
    expect(normaliseMain([m(A), m(B, true), m(C, true)])).toEqual([m(A), m(B, true), m(C)])
  })
})

describe("joinHousehold", () => {
  it("makes a first household the main one", () => {
    expect(joinHousehold([], A)).toEqual([m(A, true)])
  })
  it("adds a second household without taking over as main", () => {
    expect(joinHousehold([m(A, true)], B)).toEqual([m(A, true), m(B)])
  })
  it("leaves someone already in the household unchanged", () => {
    expect(joinHousehold([m(A, true), m(B)], B)).toEqual([m(A, true), m(B)])
  })
})

describe("leaveHousehold", () => {
  it("gives the main role to the next household when the main one is left", () => {
    expect(leaveHousehold([m(A, true), m(B)], A)).toEqual([m(B, true)])
  })
  it("keeps the main household when another is left", () => {
    expect(leaveHousehold([m(A, true), m(B)], B)).toEqual([m(A, true)])
  })
  it("leaves nothing when the only household is left", () => {
    expect(leaveHousehold([m(A, true)], A)).toEqual([])
  })
})

describe("moveMembership", () => {
  it("replaces the old household and takes over its main role", () => {
    expect(moveMembership([m(A, true), m(B)], A, C)).toEqual([m(C, true), m(B)])
  })
  it("replaces a household that is not the main one without changing the main", () => {
    expect(moveMembership([m(A, true), m(B)], B, C)).toEqual([m(A, true), m(C)])
  })
  it("just leaves the old household when already in the new one", () => {
    expect(moveMembership([m(A, true), m(B)], A, B)).toEqual([m(B, true)])
  })
  it("joins the new household when not in the old one, or in none", () => {
    expect(moveMembership([m(A, true)], B, C)).toEqual([m(A, true), m(C)])
    expect(moveMembership([], null, C)).toEqual([m(C, true)])
  })
})

describe("setMainHousehold", () => {
  it("moves the main marker", () => {
    expect(setMainHousehold([m(A, true), m(B)], B)).toEqual([m(A), m(B, true)])
  })
  it("refuses a household the person is not in", () => {
    expect(() => setMainHousehold([m(A, true)], B)).toThrow()
  })
})

describe("diffMemberships", () => {
  it("lists what to add, remove and re-mark", () => {
    const diff = diffMemberships([m(A, true), m(B)], [m(B, true), m(C)])
    expect(diff.add).toEqual([m(C)])
    expect(diff.remove).toEqual([A])
    expect(diff.changeMain).toEqual([m(B, true)])
  })
  it("has nothing to do when nothing changed", () => {
    expect(diffMemberships([m(A, true)], [m(A, true)])).toEqual({
      add: [],
      remove: [],
      changeMain: [],
    })
  })
})

describe("MoveHouseholdSchema", () => {
  const base = { personId: A, fromHouseholdId: B, alsoMoveIds: [] as string[] }
  it("accepts an existing household or a new name", () => {
    expect(
      v.safeParse(MoveHouseholdSchema, { ...base, destination: { householdId: C } }).success,
    ).toBe(true)
    const named = v.safeParse(MoveHouseholdSchema, {
      ...base,
      destination: { newName: "  Smith  " },
    })
    expect(named.success).toBe(true)
    if (named.success) expect(named.output.destination).toEqual({ newName: "Smith" })
  })
  it("refuses a blank or over-long new name, and bad ids", () => {
    expect(
      v.safeParse(MoveHouseholdSchema, { ...base, destination: { newName: "   " } }).success,
    ).toBe(false)
    expect(
      v.safeParse(MoveHouseholdSchema, { ...base, destination: { newName: "x".repeat(101) } })
        .success,
    ).toBe(false)
    expect(
      v.safeParse(MoveHouseholdSchema, { ...base, destination: { householdId: "nope" } }).success,
    ).toBe(false)
  })
  it("limits how many people come along", () => {
    const many = Array.from({ length: 21 }, () => C)
    expect(
      v.safeParse(MoveHouseholdSchema, {
        ...base,
        alsoMoveIds: many,
        destination: { householdId: C },
      }).success,
    ).toBe(false)
  })
})
