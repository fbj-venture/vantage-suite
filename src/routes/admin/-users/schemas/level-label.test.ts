import { describe, expect, it } from "vite-plus/test"

import { levelLabel } from "./permissions"

describe("levelLabel", () => {
  it("shows a stored level as words", () => {
    expect(levelLabel("viewer")).toBe("Viewer")
    expect(levelLabel("template-editor")).toBe("Template editor")
  })
})
