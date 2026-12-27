import { describe, expect, it } from "vite-plus/test"

import { breadcrumbTrail } from "./breadcrumb-trail"

const labels = (to: Parameters<typeof breadcrumbTrail>[0]) =>
  breadcrumbTrail(to).map((crumb) => crumb.label)

describe("breadcrumbTrail", () => {
  it("is the app alone for a page directly in it", () => {
    expect(labels("/serving")).toEqual(["Serving"])
    expect(labels("/people")).toEqual(["People Dashboard"])
  })

  it("includes every level above a deeper page, outermost first", () => {
    expect(breadcrumbTrail("/serving/templates")).toEqual([
      { to: "/serving", label: "Serving" },
      { to: "/serving/templates", label: "Templates" },
    ])
  })
})
