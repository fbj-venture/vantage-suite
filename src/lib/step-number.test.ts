import { describe, expect, it } from "vite-plus/test"

import { stepNumber } from "./step-number"

describe("stepNumber", () => {
  it("adds the step, within the limits", () => {
    expect(stepNumber("4", 1, 1, 52)).toBe("5")
    expect(stepNumber("1", -1, 1, 52)).toBe("1")
    expect(stepNumber("52", 1, 1, 52)).toBe("52")
    expect(stepNumber("90", -1, 1, 52)).toBe("52")
  })

  it("starts at the lowest when there is no number", () => {
    expect(stepNumber("", 1, 1, 52)).toBe("1")
    expect(stepNumber("abc", -1, 1, 52)).toBe("1")
  })
})
