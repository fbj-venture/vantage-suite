import { describe, expect, it } from "vite-plus/test"

import { isWebUrl } from "./order-rules"

describe("isWebUrl", () => {
  it("accepts http and https addresses", () => {
    expect(isWebUrl("https://youtu.be/abc?list=1")).toBe(true)
    expect(isWebUrl("http://example.org")).toBe(true)
  })

  it("refuses anything else, so a link can never run script", () => {
    for (const bad of [
      "javascript:alert(1)",
      "data:text/html,x",
      "youtube.com/x",
      "",
      "https://",
    ]) {
      expect(isWebUrl(bad)).toBe(false)
    }
  })
})
