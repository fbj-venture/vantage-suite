import type { ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { columns } from "./columns"
import { SortControl } from "./sort-control"

// The actions menu calls server functions, and is not part of these.
vi.mock("./row-actions", () => ({ RowActions: () => null }))

/** One column's cell, drawn for a user with these values. */
function cell(id: string, value: unknown, original: object = {}) {
  const column = columns.find(
    (c) => c.id === id || (c as { accessorKey?: string }).accessorKey === id,
  )!
  const draw = column.cell as (info: unknown) => ReactNode
  return renderToStaticMarkup(
    <>{draw({ getValue: () => value, row: { original: { name: "Ann", ...original } } })}</>,
  )
}

describe("card wording", () => {
  it.each([
    [true, "Active"],
    [false, "Inactive"],
  ])("says in words, on a card only, whether an account with active=%s is", (value, word) => {
    const out = cell("active", value)
    expect(out).toMatch(new RegExp(`sm:hidden[^>]*>${word}<`))
    expect(out).toMatch(/type="checkbox"[^>]*max-sm:hidden/)
  })

  it("says there are no applications, not just None", () => {
    const out = cell("apps", "", { apps: [] })
    expect(out).toMatch(/sm:hidden[^>]*>No applications</)
    expect(out).toMatch(/max-sm:hidden[^>]*>None</)
  })

  it("labels the created date on a card", () => {
    const out = cell("createdAt", new Date("2026-03-14T10:00:00Z"))
    expect(out).toMatch(/sm:hidden[^>]*>Created </)
  })
})

describe("SortControl", () => {
  const html = (desc: boolean) =>
    renderToStaticMarkup(<SortControl sort={{ id: "email", desc }} onChange={() => {}} />)

  it("offers every sortable column, with the current one chosen", () => {
    const out = html(false)
    for (const label of [
      "Name",
      "Email",
      "Role",
      "Verification",
      "Applications",
      "Active",
      "Created",
    ]) {
      expect(out).toContain(`>${label}</option>`)
    }
    expect(out).toMatch(/value="email"[^>]*selected/)
    expect(out).not.toContain(">Actions</option>")
  })

  it("says which way it is sorted", () => {
    expect(html(false)).toContain("Ascending")
    expect(html(true)).toContain("Descending")
  })

  it("is for phones only", () => {
    expect(html(false)).toMatch(/^<div class="[^"]*sm:hidden/)
  })
})
