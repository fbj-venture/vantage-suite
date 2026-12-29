import { describe, expect, it } from "vite-plus/test"

import { checkPhoto, checkThumbnail, fitSquare } from "./person-photo"

const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]

/** The smallest header that says how big a picture is. */
const png = (width: number, height: number, length = 64) => {
  const data = new Uint8Array(length)
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...u32(13)])
  data.set([...Buffer.from("IHDR"), ...u32(width), ...u32(height), 8, 6, 0, 0, 0], 12)
  return data
}

describe("checkPhoto", () => {
  it("accepts a square picture up to 800, a rounding pixel out included", () => {
    expect(checkPhoto("a.png", png(800, 800))).toEqual({
      ok: true,
      type: "image/png",
      extension: "png",
    })
    expect(checkPhoto("a.png", png(400, 401)).ok).toBe(true)
  })

  it.each([
    ["another shape", "a.png", png(800, 600)],
    ["too big", "a.png", png(801, 801)],
    ["too small", "a.png", png(127, 127)],
    ["too heavy", "a.png", png(800, 800, 2 * 1024 * 1024 + 1)],
    ["named as another type", "a.jpg", png(800, 800)],
    ["not a picture", "a.png", new Uint8Array(64)],
    ["empty", "a.png", new Uint8Array()],
  ])("refuses one that is %s", (_, name, data) => {
    expect(checkPhoto(name, data).ok).toBe(false)
  })
})

describe("checkThumbnail", () => {
  it("accepts 128 by 128 only", () => {
    expect(checkThumbnail("t.png", png(128, 128)).ok).toBe(true)
    expect(checkThumbnail("t.png", png(129, 129)).ok).toBe(false)
  })

  it("refuses one too heavy for a database row", () => {
    expect(checkThumbnail("t.png", png(128, 128, 64 * 1024 + 1)).ok).toBe(false)
  })
})

describe("fitSquare", () => {
  it("takes the middle of a wide picture, no more than 800 across", () => {
    expect(fitSquare(2000, 1000)).toEqual({ x: 500, y: 0, crop: 1000, side: 800 })
  })

  it("takes the middle of a tall one, and does not enlarge it", () => {
    expect(fitSquare(300, 500)).toEqual({ x: 0, y: 100, crop: 300, side: 300 })
  })
})
