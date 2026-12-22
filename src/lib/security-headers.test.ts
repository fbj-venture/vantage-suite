import { describe, expect, it } from "vite-plus/test"

import { SECURITY_HEADERS } from "./security-headers"

describe("SECURITY_HEADERS", () => {
  it("stops framing, type sniffing and leaking addresses, and insists on HTTPS", () => {
    expect(SECURITY_HEADERS).toEqual({
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Strict-Transport-Security": "max-age=31536000",
    })
  })
})
