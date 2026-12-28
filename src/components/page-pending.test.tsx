import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vite-plus/test"

import { getRouter } from "#/router"
import { PagePending, PendingMark } from "./page-pending"

const html = (pathname: string) => renderToStaticMarkup(<PendingMark pathname={pathname} />)

describe("PendingMark", () => {
  it.each(["admin", "people", "serving", "groups", "shepherding", "calendar"])(
    "shows the %s icon in its colour while heading there",
    (app) => {
      expect(html(`/${app}`)).toContain(`text-app-${app}`)
      expect(html(`/${app}/some/page`)).toContain(`text-app-${app}`)
    },
  )

  it("shows a neutral icon anywhere else", () => {
    for (const pathname of ["/", "/sign-in", "/toString"]) {
      expect(html(pathname)).toContain("<svg")
      expect(html(pathname)).not.toContain("text-app-")
    }
  })

  it("pulses, unless reduced motion is asked for, and says that the page is loading", () => {
    const out = html("/serving")
    expect(out).toContain('role="status"')
    expect(out).toContain("animate-pulse")
    expect(out).toContain("motion-reduce:animate-none")
    expect(out).toContain("Loading")
  })
})

describe("slow page changes", () => {
  it("show it after a short wait, and keep it long enough not to flash", () => {
    const { options } = getRouter()
    expect(options.defaultPendingComponent).toBe(PagePending)
    expect(options.defaultPendingMs).toBe(300)
    expect(options.defaultPendingMinMs).toBe(500)
  })
})
