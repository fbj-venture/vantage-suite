import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { removePersonPhoto, setPersonPhoto } from "./person-photo"

// The database and the file storage are stood in for.
const held = vi.hoisted(() => ({
  person: true,
  key: null as string | null,
  saved: undefined as Record<string, unknown> | undefined,
  uploaded: [] as string[],
  deleted: [] as string[],
}))

vi.mock("./storage", () => ({
  uploadFile: async (key: string) => void held.uploaded.push(key),
  deleteFile: async (key: string) => void held.deleted.push(key),
}))
vi.mock("#/db", () => {
  const rows = () => (held.person ? [{ key: held.key }] : [])
  const tx = {
    select: () => ({ from: () => ({ where: () => ({ for: async () => rows() }) }) }),
    update: () => ({
      set: (values: Record<string, unknown>) => ({ where: async () => (held.saved = values) }),
    }),
  }
  return { db: { transaction: (run: (t: unknown) => unknown) => run(tx) } }
})

beforeEach(() => {
  Object.assign(held, { person: true, key: null, saved: undefined, uploaded: [], deleted: [] })
})

const upload = () =>
  setPersonPhoto(
    "p1",
    new Uint8Array([1]),
    { type: "image/webp", extension: "webp" },
    "data:image/webp;base64,AA==",
    "Ann",
  )

describe("setPersonPhoto", () => {
  it("stores the photo and records its key and thumbnail", async () => {
    await upload()
    expect(held.uploaded[0]).toMatch(/^people\/p1\/[\w-]+\.webp$/)
    expect(held.saved).toMatchObject({
      photoKey: held.uploaded[0],
      photoThumbnail: "data:image/webp;base64,AA==",
      updatedBy: "Ann",
    })
    expect(held.deleted).toEqual([])
  })

  it("deletes the photo it replaces", async () => {
    held.key = "people/p1/old.webp"
    await upload()
    expect(held.deleted).toEqual(["people/p1/old.webp"])
  })

  it("leaves no file behind when the person has gone", async () => {
    held.person = false
    await expect(upload()).rejects.toThrow("no longer exists")
    expect(held.deleted).toEqual(held.uploaded)
  })
})

describe("removePersonPhoto", () => {
  it("clears the record and deletes the file", async () => {
    held.key = "people/p1/old.webp"
    await removePersonPhoto("p1", "Ann")
    expect(held.saved).toMatchObject({ photoKey: null, photoThumbnail: null })
    expect(held.deleted).toEqual(["people/p1/old.webp"])
  })
})
