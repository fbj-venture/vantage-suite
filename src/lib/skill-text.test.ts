import { describe, expect, it } from "vite-plus/test"

import { isValidSkill, SKILL_MAX_LENGTH, skillKey, splitSkills, tidySkill } from "./skill-text"

describe("tidySkill", () => {
  it("trims and collapses whitespace, keeping the case typed", () => {
    expect(tidySkill("  Sound \t desk \n")).toBe("Sound desk")
  })

  it("turns a phone's curly apostrophe into a plain one", () => {
    expect(tidySkill("Children’s ministry")).toBe("Children's ministry")
  })
})

describe("skillKey", () => {
  it.each([
    ["  electrician ", "Electrician"],
    ["First-Aid", "first aid"],
    ["First - Aid", "first aid"],
    ["Café management", "Cafe management"],
    ["Children’s work", "children's work"],
  ])("treats %j and %j as the same skill", (a, b) => {
    expect(skillKey(a)).toBe(skillKey(b))
  })

  it.each([
    ["C#", "C"],
    ["C++", "C"],
    ["Plumber", "Plumbing"],
    ["Sound desk", "Sounddesk"],
  ])("keeps %j and %j apart", (a, b) => {
    expect(skillKey(a)).not.toBe(skillKey(b))
  })
})

describe("isValidSkill", () => {
  it.each(["C", "C#", "C++", "Health & safety", "A/V", "Node.js", "Cooking (bulk)", "Café"])(
    "accepts %j",
    (name) => {
      expect(isValidSkill(name)).toBe(true)
    },
  )

  it.each(["", "   ", "-", "&", "a,b", "<b>", "50% off", "me@example.com"])(
    "rejects %j",
    (name) => {
      expect(isValidSkill(name)).toBe(false)
    },
  )

  it("allows the maximum length after tidying, and no more", () => {
    expect(isValidSkill(`  ${"a".repeat(SKILL_MAX_LENGTH)}  `)).toBe(true)
    expect(isValidSkill("a".repeat(SKILL_MAX_LENGTH + 1))).toBe(false)
  })
})

describe("splitSkills", () => {
  it("splits on commas and new lines, dropping blanks", () => {
    expect(splitSkills("plumbing, tiling,\n,  Sound   desk ,")).toEqual([
      "plumbing",
      "tiling",
      "Sound desk",
    ])
  })

  it("keeps the first spelling of a repeated skill", () => {
    expect(splitSkills("First-Aid, first aid")).toEqual(["First-Aid"])
  })
})
