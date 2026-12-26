import { describe, expect, it } from "vite-plus/test"

import { copyTitle, leaderAfterRemoval, TEMPLATE_NAME_MAX, tidyName } from "./template-rules"

describe("tidyName", () => {
  it("trims and collapses spaces", () => {
    expect(tidyName("  Sunday   Morning ")).toBe("Sunday Morning")
  })
})

describe("copyTitle", () => {
  it("adds (copy)", () => {
    expect(copyTitle("Sunday", ["Sunday"])).toBe("Sunday (copy)")
  })

  it("numbers further copies, ignoring case", () => {
    expect(copyTitle("Sunday", ["Sunday", "sunday (COPY)"])).toBe("Sunday (copy 2)")
    expect(copyTitle("Sunday", ["Sunday (copy)", "Sunday (copy 2)"])).toBe("Sunday (copy 3)")
  })

  it("stays within the longest name allowed", () => {
    const long = "a".repeat(TEMPLATE_NAME_MAX)
    expect(copyTitle(long, [long])).toHaveLength(TEMPLATE_NAME_MAX)
  })
})

describe("leaderAfterRemoval", () => {
  const assignments = [
    { id: "drums-sam", personId: "sam" },
    { id: "vocals-sam", personId: "sam" },
    { id: "drums-lee", personId: "lee" },
  ]

  it("leaves a leader whose assignment stays", () => {
    expect(leaderAfterRemoval("drums-sam", assignments, ["drums-lee"])).toBe("drums-sam")
  })

  it("moves to another role the leader still holds in the team", () => {
    expect(leaderAfterRemoval("drums-sam", assignments, ["drums-sam"])).toBe("vocals-sam")
  })

  it("has no leader once they hold no role in the team", () => {
    expect(leaderAfterRemoval("drums-lee", assignments, ["drums-lee"])).toBeNull()
    expect(leaderAfterRemoval("drums-sam", assignments, ["drums-sam", "vocals-sam"])).toBeNull()
  })

  it("stays with no leader", () => {
    expect(leaderAfterRemoval(null, assignments, ["drums-sam"])).toBeNull()
  })
})
