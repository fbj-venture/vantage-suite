import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vite-plus/test"

import { ExportWarning } from "./export-dialog"

describe("ExportWarning", () => {
  it("warns against misusing the data", () => {
    const out = renderToStaticMarkup(<ExportWarning />)
    expect(out).toContain("personal information")
    expect(out).toContain("children")
    expect(out).toContain("Misusing")
  })
})
