import { describe, expect, it } from "vite-plus/test"

import { answeredBy } from "./answered-by"

describe("answeredBy", () => {
  it("names whoever answered for the person", () => {
    expect(answeredBy("accepted", "Jane Smith", "John Smith")).toBe("Jane Smith")
    expect(answeredBy("declined", "Jane Smith", "John Smith")).toBe("Jane Smith")
  })

  it("names nobody when they answered themselves", () => {
    expect(answeredBy("accepted", "John Smith", "John Smith")).toBeNull()
  })

  it("names whoever answered for a person with no account", () => {
    expect(answeredBy("accepted", "Jane Smith", null)).toBe("Jane Smith")
  })

  it("names nobody while there is no answer", () => {
    expect(answeredBy(null, "Jane Smith", "John Smith")).toBeNull()
  })
})
