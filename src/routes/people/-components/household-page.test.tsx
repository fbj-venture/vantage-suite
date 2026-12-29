import { renderToStaticMarkup } from "react-dom/server"
import type { ReactNode } from "react"
import { describe, expect, it, vi } from "vite-plus/test"

import { HouseholdPage } from "./household-page"

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, params }: { children: ReactNode; to: string; params?: object }) => (
    <a data-to={to} data-params={JSON.stringify(params)}>
      {children}
    </a>
  ),
}))
vi.mock("@tanstack/react-query", () => ({
  useMutation: () => ({ isPending: false, mutate: () => {} }),
  useQueryClient: () => ({}),
}))
vi.mock("./primary-contact", () => ({ primaryContactMutation: () => ({}) }))
vi.mock("./household.fn", () => ({ renameHousehold: () => {} }))

const member = (id: string, firstName: string, over = {}) => ({
  id,
  firstName,
  nickname: null,
  lastName: "Cole",
  isChild: false,
  isActive: true,
  photoThumbnail: null,
  ...over,
})
const home = {
  id: "h1",
  name: "Cole home",
  primaryContactId: "a",
  members: [member("a", "Ann"), member("b", "Ben", { isChild: true, isActive: false })],
}

describe("HouseholdPage", () => {
  const out = renderToStaticMarkup(<HouseholdPage home={home} cameFrom={{ from: "list" }} />)

  it("has the name ready to edit", () => {
    expect(out).toMatch(/<input[^>]*value="Cole home"/)
  })

  it("has a primary contact choice for each person, with the current one picked", () => {
    const radios = out.match(/<input[^>]*type="radio"[^>]*>/g) ?? []
    expect(radios).toHaveLength(2)
    expect(radios[0]).toContain('aria-label="Ann Cole is the primary contact"')
    expect(radios[0]).toContain('checked=""')
    expect(radios[1]).not.toContain("checked")
  })

  it("links to each person in the household", () => {
    expect(out).toContain("Ann Cole")
    expect(out).toContain("Ben Cole")
    for (const id of ["a", "b"]) {
      expect(out).toContain(`data-params="{&quot;personId&quot;:&quot;${id}&quot;}"`)
    }
    expect(out).toContain("Child")
    expect(out).toContain("Inactive")
  })
})
