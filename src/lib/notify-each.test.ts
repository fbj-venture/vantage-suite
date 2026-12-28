import { describe, expect, it } from "vite-plus/test"

import { sendEach } from "./notify-each"

const batch = (serviceId: string, ...recipientIds: string[]) => ({
  serviceId,
  label: `Service ${serviceId}`,
  recipientIds,
})

describe("sending for several services", () => {
  it("sends each service its own recipients and adds up what was sent", async () => {
    const asked: [string, string[]][] = []
    const outcome = await sendEach(
      [batch("a", "1", "2"), batch("b", "3")],
      async (serviceId, recipientIds) => {
        asked.push([serviceId, recipientIds])
        return { ok: true, sent: recipientIds.length, failed: [] }
      },
    )

    expect(asked).toEqual([
      ["a", ["1", "2"]],
      ["b", ["3"]],
    ])
    expect(outcome).toEqual({ sent: 3, failed: [], errors: [] })
  })

  it("leaves out a service with nobody ticked", async () => {
    const asked: string[] = []
    await sendEach([batch("a"), batch("b", "1")], async (serviceId) => {
      asked.push(serviceId)
      return { ok: true, sent: 1, failed: [] }
    })

    expect(asked).toEqual(["b"])
  })

  it("carries on past a service that fails, saying which", async () => {
    const outcome = await sendEach(
      [batch("a", "1"), batch("b", "2"), batch("c", "3")],
      async (serviceId) => {
        if (serviceId === "a") return { ok: false, error: "This service has passed." }
        if (serviceId === "b") throw new Error("network")
        return { ok: true, sent: 0, failed: [{ name: "Ann" }] }
      },
    )

    expect(outcome).toEqual({
      sent: 0,
      failed: ["Ann"],
      errors: [
        "Service a: This service has passed.",
        "Service b: the notifications could not be sent.",
      ],
    })
  })
})
