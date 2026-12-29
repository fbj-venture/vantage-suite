import { betterAuth } from "better-auth"
import { memoryAdapter } from "better-auth/adapters/memory"
import { admin } from "better-auth/plugins"
import { describe, expect, it } from "vite-plus/test"

import { enforcePasswordRules } from "./password-rules-hook"

// A real Better Auth, holding everything in memory, set up as the app's is where it matters here.
const make = () =>
  betterAuth({
    baseURL: "http://localhost:3000",
    secret: "a-secret-only-used-by-this-test-0123456789",
    database: memoryAdapter({ user: [], account: [], session: [], verification: [] }),
    emailAndPassword: { enabled: true, minPasswordLength: 12, maxPasswordLength: 128 },
    plugins: [admin()],
    hooks: { before: enforcePasswordRules },
  })

/** Long enough for Better Auth, but with no capital, digit or special character. */
const WEAK = "abcdefghijklmnop"
const STRONG = "Abcdefghij1!klmn"

describe("enforcePasswordRules", () => {
  it("refuses a weak password for a new account, and takes a strong one or none", async () => {
    const auth = make()
    const create = (email: string, password?: string) =>
      auth.api.createUser({ body: { name: "Ann", email, password } })
    await expect(create("a@example.com", WEAK)).rejects.toThrow("uppercase")
    await expect(create("b@example.com", "x")).rejects.toThrow("at least 12")
    await expect(create("c@example.com", STRONG)).resolves.toBeTruthy()
    await expect(create("d@example.com")).resolves.toBeTruthy()
  })

  it.each(["/reset-password", "/change-password"])(
    "refuses a weak one sent to %s",
    async (path) => {
      const response = await make().handler(
        new Request(`http://localhost:3000/api/auth${path}`, {
          method: "POST",
          headers: { "content-type": "application/json", origin: "http://localhost:3000" },
          body: JSON.stringify({ newPassword: WEAK, currentPassword: STRONG, token: "none" }),
        }),
      )
      expect(response.status).toBe(400)
      expect(await response.text()).toContain("uppercase")
    },
  )
})
