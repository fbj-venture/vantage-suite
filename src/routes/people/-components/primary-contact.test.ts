import { QueryClient, MutationObserver } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { primaryContactMutation } from "./primary-contact"

const server = vi.hoisted(() => ({ fail: false, seen: undefined as unknown }))
const read = vi.hoisted(() => ({ current: (): unknown => undefined }))

vi.mock("./household.fn", () => ({
  getHousehold: () => {},
  setPrimaryContact: async () => {
    // What the screen shows while the server is still working.
    server.seen = read.current()
    if (server.fail) throw new Error("no")
    return { ok: true }
  },
}))
vi.mock("sonner", () => ({ toast: { success: () => {}, error: () => {} } }))

const key = ["people", "household", "h1"]
let client: QueryClient
const shown = () => client.getQueryData<{ primaryContactId: string }>(key)?.primaryContactId

beforeEach(() => {
  client = new QueryClient()
  client.setQueryData(key, { id: "h1", primaryContactId: "a" })
  read.current = shown
})

const pick = (id: string) =>
  new MutationObserver(client, primaryContactMutation(client, "h1")).mutate(id)

describe("primaryContactMutation", () => {
  it("shows the new contact before the server answers, and keeps it", async () => {
    server.fail = false
    await pick("b")
    expect(server.seen).toBe("b")
    expect(shown()).toBe("b")
  })

  it("puts the old one back if the save fails", async () => {
    server.fail = true
    await expect(pick("b")).rejects.toThrow("no")
    expect(server.seen).toBe("b")
    expect(shown()).toBe("a")
  })
})
