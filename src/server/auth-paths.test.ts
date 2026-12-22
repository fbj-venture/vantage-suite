import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

// Names are stamped on People records, so users must not be able to rename themselves through
// Better Auth's HTTP handler. Read as text: importing auth needs a configured environment.
describe("auth config", () => {
  it("disables the self-service update-user endpoint", () => {
    const source = readFileSync(new URL("../lib/auth.ts", import.meta.url), "utf8")
    expect(source).toMatch(/disabledPaths:\s*\[[^\]]*"\/update-user"/)
  })
})
