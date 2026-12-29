import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vite-plus/test"

import { SessionList } from "./session-list"

const sessions = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: String(i),
    createdAt: new Date("2026-03-14T10:00:00Z"),
    expiresAt: new Date("2026-03-21T10:00:00Z"),
    ipAddress: `10.0.0.${i}`,
    userAgent: null,
    impersonatedBy: null,
  }))

const html = (count: number) => renderToStaticMarkup(<SessionList sessions={sessions(count)} />)
const shown = (out: string) => out.match(/<li/g)?.length ?? 0

describe("SessionList", () => {
  it("shows the first five, and an ellipsis for the rest", () => {
    const out = html(12)
    expect(shown(out)).toBe(5)
    expect(out).toContain("10.0.0.4")
    expect(out).not.toContain("10.0.0.5")
    expect(out).toContain('aria-label="Show 5 more sessions"')
    expect(out).toContain("…")
  })

  it("says how many are left when fewer than five", () => {
    expect(html(6)).toContain('aria-label="Show 1 more session"')
  })

  it("has no ellipsis when five or fewer", () => {
    expect(shown(html(5))).toBe(5)
    expect(html(5)).not.toContain("<button")
  })
})
