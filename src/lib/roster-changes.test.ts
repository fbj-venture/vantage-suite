import { describe, expect, it } from "vite-plus/test"

import { applyRosterChanges, type RosterChange } from "./roster-changes"

const teams = [
  {
    id: "band",
    name: "Band",
    description: null,
    roles: [
      {
        id: "drums",
        name: "Drums",
        description: null,
        people: [{ id: "a1", personId: "sam", name: "Sam", isChild: false, isActive: true }],
      },
    ],
  },
  { id: "welcome", name: "Welcome", description: null, roles: [] },
]

const apply = (...changes: RosterChange[]) => applyRosterChanges(teams, changes)
const lee = { personId: "lee", name: "Lee", isChild: false }

describe("applyRosterChanges", () => {
  it("leaves the teams alone with no changes", () => {
    expect(apply()).toEqual(teams)
  })

  it("adds a person, marked as saving, and only once", () => {
    const add: RosterChange = { type: "addPerson", roleId: "drums", tempId: "t", person: lee }
    const people = apply(add, add)[0].roles[0].people
    expect(people.map((p) => [p.id, p.saving ?? false])).toEqual([
      ["a1", false],
      ["t", true],
    ])
  })

  it("does not add someone the saved data already has", () => {
    const person = { personId: "sam", name: "Sam", isChild: false }
    const after = apply({ type: "addPerson", roleId: "drums", tempId: "t", person })
    expect(after[0].roles[0].people).toHaveLength(1)
  })

  it("removes people, roles and teams", () => {
    expect(apply({ type: "removePerson", assignmentId: "a1" })[0].roles[0].people).toEqual([])
    expect(apply({ type: "deleteRole", roleId: "drums" })[0].roles).toEqual([])
    expect(apply({ type: "deleteTeam", teamId: "band" }).map((t) => t.id)).toEqual(["welcome"])
  })

  it("adds a team with its Default role, unless the saved data has one of that name", () => {
    const after = apply({ type: "addTeam", tempId: "t", name: "Tech", description: null })
    expect(after[2]).toMatchObject({ id: "t", name: "Tech", saving: true })
    expect(after[2].roles).toMatchObject([{ name: "Default", people: [], saving: true }])
    const again = apply({ type: "addTeam", tempId: "t", name: "band", description: null })
    expect(again).toHaveLength(2)
  })

  it("adds a role to a team", () => {
    const change = { teamId: "welcome", tempId: "t", name: "Door", description: null }
    expect(apply({ type: "addRole", ...change })[1].roles).toMatchObject([
      { id: "t", name: "Door", people: [], saving: true },
    ])
  })

  it("renames a team or a role", () => {
    const after = apply(
      { type: "updateTeam", teamId: "band", name: "Worship", description: "d" },
      { type: "updateRole", roleId: "drums", name: "Kit", description: null },
    )
    expect(after[0]).toMatchObject({ name: "Worship", description: "d", saving: true })
    expect(after[0].roles[0]).toMatchObject({ name: "Kit", saving: true })
  })
})
