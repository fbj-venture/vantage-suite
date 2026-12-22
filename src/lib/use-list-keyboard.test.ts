import { describe, expect, it } from "vite-plus/test"

import { arrowTarget } from "./use-list-keyboard"

describe("arrowTarget", () => {
  it("moves between results", () => {
    expect(arrowTarget("ArrowDown", 0, 3)).toBe(1)
    expect(arrowTarget("ArrowUp", 2, 3)).toBe(1)
  })

  it("loops from the last result to the first", () => {
    expect(arrowTarget("ArrowDown", 2, 3)).toBe(0)
  })

  it("goes back to the search box from the first result", () => {
    expect(arrowTarget("ArrowUp", 0, 3)).toBe("input")
  })

  it("ignores other keys", () => {
    expect(arrowTarget("Enter", 0, 3)).toBeNull()
  })
})
