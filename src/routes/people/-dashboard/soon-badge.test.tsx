import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vite-plus/test"

import { SoonBadge } from "./soon-badge"

const html = (daysAway: number) =>
  renderToStaticMarkup(<SoonBadge daysAway={daysAway}>label</SoonBadge>)

describe("SoonBadge", () => {
  it("is in the danger colour today", () => {
    expect(html(0)).toContain('data-variant="destructive"')
  })

  it.each([1, 2, 3])("is in the warning colour %i days ahead", (days) => {
    expect(html(days)).toContain("bg-amber-500")
  })

  it.each([4, 30, -1, -2])("is plain %i days away", (days) => {
    expect(html(days)).toContain('data-variant="secondary"')
    expect(html(days)).not.toContain("amber")
  })
})
