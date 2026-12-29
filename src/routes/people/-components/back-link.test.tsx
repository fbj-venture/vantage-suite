import { renderToStaticMarkup } from "react-dom/server"
import type { ReactNode } from "react"
import { describe, expect, it, vi } from "vite-plus/test"

import { BackLink } from "./back-link"

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}))

describe("BackLink", () => {
  it("names and leads to where the user came from", () => {
    const out = renderToStaticMarkup(<BackLink cameFrom={{ from: "list" }} />)
    expect(out).toContain('href="/people/list"')
    expect(out).toContain("Back to the list")
  })
})
