import { describe, expect, it } from "vite-plus/test"

import {
  assertCan,
  canDeletePeopleData,
  canEditMedicalNotes,
  canEditPeople,
  canEditSkills,
  canReadMedicalNotes,
  canViewPeople,
  definePeoplePermissions,
  canEditPhoto,
} from "./people-permissions"

describe("definePeoplePermissions", () => {
  it("allows nothing without levels", () => {
    for (const levels of [null, undefined, []]) {
      const ability = definePeoplePermissions(levels)
      expect(ability.can("viewer", "People")).toBe(false)
      expect(ability.can("editor", "People")).toBe(false)
      expect(ability.can("manage", "People")).toBe(false)
    }
  })

  it("lets a viewer read, and nothing else", () => {
    const ability = definePeoplePermissions(["viewer"])
    expect(ability.can("viewer", "People")).toBe(true)
    expect(ability.can("editor", "People")).toBe(false)
    expect(ability.can("manage", "People")).toBe(false)
  })

  it("keeps editor separate from viewer", () => {
    const ability = definePeoplePermissions(["editor"])
    expect(ability.can("editor", "People")).toBe(true)
    expect(ability.can("viewer", "People")).toBe(false)
  })

  it("lets all do everything", () => {
    const ability = definePeoplePermissions(["all"])
    expect(ability.can("viewer", "People")).toBe(true)
    expect(ability.can("editor", "People")).toBe(true)
    expect(ability.can("manage", "People")).toBe(true)
  })

  it("combines levels and ignores unknown ones", () => {
    const ability = definePeoplePermissions(["viewer", "editor", "bogus"])
    expect(ability.can("viewer", "People")).toBe(true)
    expect(ability.can("editor", "People")).toBe(true)
    expect(ability.can("manage", "People")).toBe(false)
  })
})

describe("medical notes and editing", () => {
  const cases = [
    { levels: null, notes: false, edit: false },
    { levels: [], notes: false, edit: false },
    { levels: ["viewer"], notes: false, edit: false },
    { levels: ["editor"], notes: true, edit: true },
    { levels: ["viewer", "editor"], notes: true, edit: true },
    { levels: ["all"], notes: true, edit: true },
  ]

  it.each(cases)("levels $levels: medical notes $notes, edit $edit", ({ levels, notes, edit }) => {
    const ability = definePeoplePermissions(levels)
    expect(canReadMedicalNotes(ability)).toBe(notes)
    expect(canEditPeople(ability)).toBe(edit)
  })

  it("lets only `all` delete contact details", () => {
    expect(canDeletePeopleData(definePeoplePermissions(["viewer"]))).toBe(false)
    expect(canDeletePeopleData(definePeoplePermissions(["editor"]))).toBe(false)
    expect(canDeletePeopleData(definePeoplePermissions(["viewer", "editor"]))).toBe(false)
    expect(canDeletePeopleData(definePeoplePermissions(["all"]))).toBe(true)
    expect(canDeletePeopleData(definePeoplePermissions(null))).toBe(false)
  })
})

describe("viewing, medical notes and assertCan", () => {
  const viewer = definePeoplePermissions(["viewer"])
  const editor = definePeoplePermissions(["viewer", "editor"])
  const all = definePeoplePermissions(["all"])
  const none = definePeoplePermissions(null)

  it("lets viewer, and `all`, view people; editor alone does not (it is a level of its own)", () => {
    expect(canViewPeople(viewer)).toBe(true)
    expect(canViewPeople(all)).toBe(true)
    expect(canViewPeople(definePeoplePermissions(["editor"]))).toBe(false)
    expect(canViewPeople(none)).toBe(false)
  })

  it("lets only editors and above change medical notes", () => {
    expect(canEditMedicalNotes(viewer)).toBe(false)
    expect(canEditMedicalNotes(editor)).toBe(true)
    expect(canEditMedicalNotes(all)).toBe(true)
    expect(canEditMedicalNotes(none)).toBe(false)
  })

  it("assertCan throws when the rule is not met, and passes when it is", () => {
    expect(() => assertCan(viewer, canEditPeople)).toThrow("Not authorised")
    expect(() => assertCan(none, canViewPeople)).toThrow("Not authorised")
    expect(() => assertCan(editor, canEditPeople)).not.toThrow()
    expect(() => assertCan(editor, canDeletePeopleData)).toThrow()
    expect(() => assertCan(all, canDeletePeopleData)).not.toThrow()
  })
})

describe("canEditSkills", () => {
  it.each([
    { levels: null, own: true, edit: false },
    { levels: ["viewer"], own: false, edit: false },
    { levels: ["viewer"], own: true, edit: true },
    { levels: ["editor"], own: false, edit: true },
    { levels: ["all"], own: false, edit: true },
  ])("for $levels on own record: $own is $edit", ({ levels, own, edit }) => {
    expect(canEditSkills(definePeoplePermissions(levels), own)).toBe(edit)
  })
})

describe("canEditPhoto", () => {
  const holding = (...levels: string[]) => definePeoplePermissions(levels)

  it("lets an editor change anyone's photo", () => {
    expect(canEditPhoto(holding("editor"), false)).toBe(true)
  })

  it("lets a viewer change only their own", () => {
    expect(canEditPhoto(holding("viewer"), true)).toBe(true)
    expect(canEditPhoto(holding("viewer"), false)).toBe(false)
  })

  it("gives nothing to someone without People access, even for their own", () => {
    expect(canEditPhoto(holding(), true)).toBe(false)
  })
})
