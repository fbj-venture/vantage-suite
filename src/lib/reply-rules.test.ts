import { describe, expect, it } from "vite-plus/test"

import { replyChange } from "./reply-rules"

describe("replyChange", () => {
  it("needs a reason to decline after accepting", () => {
    expect(replyChange("accepted", "declined", "  ")).toEqual({
      ok: false,
      error: expect.any(String),
    })
    expect(replyChange("accepted", "declined", " Away ")).toEqual({
      ok: true,
      reply: "declined",
      declineReason: "Away",
    })
  })

  it("needs none otherwise, and an acceptance clears it", () => {
    expect(replyChange(null, "declined")).toMatchObject({ ok: true, declineReason: null })
    expect(replyChange("declined", "accepted", "old")).toMatchObject({ declineReason: null })
  })

  it("keeps the reason when already declined", () => {
    expect(replyChange("declined", "declined", undefined, "Away")).toMatchObject({
      declineReason: "Away",
    })
  })
})
