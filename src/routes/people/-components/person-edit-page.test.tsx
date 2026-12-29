import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { PersonEditPage } from "./person-edit-page"

// Everything around the page is stood in for: only the page's own buttons are looked at.
vi.mock("@tanstack/react-router", () => ({
  getRouteApi: () => ({ useLoaderData: () => ({ id: "u" }) }),
  useBlocker: () => ({ status: "idle" }),
}))
vi.mock("@tanstack/react-query", () => ({
  queryOptions: (options: unknown) => options,
  useQuery: () => ({
    data: { id: "p", firstName: "Ann", lastName: "Smith", isActive: true },
    isPending: false,
    isError: false,
  }),
}))
vi.mock("#/permissions/use-people-ability", async () => {
  const { definePeoplePermissions } = await import("#/permissions/people-permissions")
  return { usePeopleAbility: () => definePeoplePermissions(["editor"]) }
})
vi.mock("./person-details.queries", () => ({ personDetailsQuery: () => ({}) }))
vi.mock("./person-edit-tabs", () => ({ PersonEditTabs: () => <div>tabs</div> }))
vi.mock("./back-link", () => ({ BackLink: () => null }))
vi.mock("#/components/app-breadcrumb", () => ({ AppBreadcrumb: () => null }))

describe("PersonEditPage", () => {
  it("has an outline Done button with a tick, on the name's line, at the right", () => {
    const out = renderToStaticMarkup(
      <PersonEditPage personId="p" cameFrom={{ from: "list" }} onClose={() => {}} />,
    )
    // Straight after the heading, inside the same row, and nowhere else.
    expect(out).toMatch(/Edit Ann Smith<\/h1><button[^>]*data-variant="outline"[^>]*ml-auto/)
    expect(out).toMatch(/lucide-check[\s\S]{0,400}Done<\/button><\/div>/)
    expect(out.match(/>Done</g) ?? out.match(/Done<\/button>/g)).toHaveLength(1)
  })
})
