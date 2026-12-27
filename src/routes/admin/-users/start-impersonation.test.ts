import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { getSessionUser } from "#/server/session"
import { impersonateUser } from "./impersonate.fn"
import { startImpersonation } from "./start-impersonation"

vi.mock("#/server/session", () => ({ getSessionUser: vi.fn() }))
vi.mock("./impersonate.fn", () => ({ impersonateUser: vi.fn() }))

describe("startImpersonation", () => {
  const calls: string[] = []
  const queryClient = {
    removeQueries: ({ queryKey }: { queryKey: string[] }) => calls.push(`remove ${queryKey[0]}`),
  }
  const router = {
    navigate: async ({ to }: { to: string }) => void calls.push(`navigate ${to}`),
    invalidate: async () => void calls.push("invalidate"),
  }
  const start = () =>
    startImpersonation({
      userId: "u",
      queryClient: queryClient as never,
      router: router as never,
    })

  beforeEach(() => {
    calls.length = 0
    vi.mocked(impersonateUser).mockResolvedValue({ ok: true })
    vi.mocked(getSessionUser).mockResolvedValue({ role: "user" } as never)
  })

  // Navigating does not rerun the root loader, so only invalidating shows the banner.
  it("leaves the admin screens, then reloads so the banner appears", async () => {
    await start()
    expect(calls).toEqual([
      "remove permissions",
      "navigate /dashboard",
      "remove admin",
      "invalidate",
    ])
  })

  it("changes nothing when impersonating is refused", async () => {
    vi.mocked(impersonateUser).mockResolvedValue({ ok: false, error: "No" })
    expect(await start()).toEqual({ ok: false, error: "No" })
    expect(calls).toEqual([])
  })
})
