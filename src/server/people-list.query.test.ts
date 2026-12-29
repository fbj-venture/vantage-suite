import { describe, expect, it, vi } from "vite-plus/test"

import { listEveryone } from "./people-list.query"

const selected = vi.hoisted(() => [] as string[])

vi.mock("#/db", () => {
  const rows = [
    [{ id: "a" }, { id: "b" }],
    [
      { personId: "a", id: "h1", name: "Main" },
      { personId: "a", id: "h2", name: "Other" },
    ],
  ]
  let call = 0
  return {
    db: {
      select: (fields: Record<string, unknown>) => {
        selected.push(...Object.keys(fields))
        const result = Promise.resolve(rows[call++])
        // Awaitable as it stands, or after joining and ordering.
        const chain = Object.assign(result, {
          from: () => chain,
          innerJoin: () => chain,
          orderBy: () => result,
        })
        return chain
      },
    },
  }
})

describe("listEveryone", () => {
  it("gives each person their households, and reads nothing sensitive", async () => {
    expect(await listEveryone()).toEqual([
      { id: "a", households: ["Main", "Other"], householdId: "h1" },
      { id: "b", households: [] },
    ])
    expect(selected).toContain("photoThumbnail")
    expect(selected).not.toContain("medicalNotes")
    expect(selected).not.toContain("photoKey")
  })
})
