import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { deleteOwnBlockout, saveOwnBlockout } from "./own-blockouts"

const saved = vi.hoisted(() => ({ save: vi.fn(), remove: vi.fn() }))

vi.mock("#/db", () => ({ db: { transaction: (run: (tx: object) => unknown) => run({}) } }))
// An account whose person answers for themselves and one child.
vi.mock("./my-serving.query", () => ({
  answersFor: async () => ({ myId: "me", ids: ["me", "child"] }),
}))
vi.mock("./blockout.query", () => ({ saveBlockout: saved.save, deleteBlockout: saved.remove }))

beforeEach(() => {
  saved.save.mockReset().mockResolvedValue({ ok: true })
  saved.remove.mockReset().mockResolvedValue({ ok: true })
})

const input = (personId: string) => ({
  personId,
  from: "2031-01-01",
  to: "2031-01-02",
  reason: null,
})

describe.each(["me", "child"])("for %s", (personId) => {
  it("saves and deletes", async () => {
    await expect(saveOwnBlockout("u", input(personId), "Name")).resolves.toEqual({ ok: true })
    await expect(deleteOwnBlockout("u", "b", personId)).resolves.toEqual({ ok: true })
    expect(saved.save).toHaveBeenCalledOnce()
    expect(saved.remove).toHaveBeenCalledOnce()
  })
})

it("refuses anyone else's dates", async () => {
  await expect(saveOwnBlockout("u", input("other"), "Name")).rejects.toThrow("Not authorised")
  await expect(deleteOwnBlockout("u", "b", "other")).rejects.toThrow("Not authorised")
  expect(saved.save).not.toHaveBeenCalled()
  expect(saved.remove).not.toHaveBeenCalled()
})
