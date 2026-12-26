import { describe, expect, it } from "vite-plus/test"

import { checkSeriesImage, SERIES_IMAGE_MAX_BYTES } from "./series-image"

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPEG = [0xff, 0xd8, 0xff, 0xe0]
const WEBP = [...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP")]

const bytes = (head: number[], length = 64) => {
  const data = new Uint8Array(length)
  data.set(head)
  return data
}

describe("checkSeriesImage", () => {
  it.each([
    { name: "a.png", head: PNG, type: "image/png", extension: "png" },
    { name: "a.jpg", head: JPEG, type: "image/jpeg", extension: "jpg" },
    { name: "A.JPEG", head: JPEG, type: "image/jpeg", extension: "jpg" },
    { name: "a.webp", head: WEBP, type: "image/webp", extension: "webp" },
  ])("accepts $name", ({ name, head, type, extension }) => {
    expect(checkSeriesImage(name, bytes(head))).toEqual({ ok: true, type, extension })
  })

  it.each([
    ["an SVG", "a.svg", [...Buffer.from("<svg>")]],
    ["a GIF", "a.gif", [...Buffer.from("GIF89a")]],
    ["HTML named as a picture", "a.png", [...Buffer.from("<html>")]],
    ["a PNG named as a JPEG", "a.jpg", PNG],
    ["a picture with no extension", "png", PNG],
    ["another RIFF file", "a.webp", [...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WAVE")]],
  ])("rejects %s", (_, name, head) => {
    expect(checkSeriesImage(name, bytes(head)).ok).toBe(false)
  })

  it("rejects an empty file", () => {
    expect(checkSeriesImage("a.png", new Uint8Array()).ok).toBe(false)
  })

  it("allows the maximum size and no more", () => {
    expect(checkSeriesImage("a.png", bytes(PNG, SERIES_IMAGE_MAX_BYTES)).ok).toBe(true)
    expect(checkSeriesImage("a.png", bytes(PNG, SERIES_IMAGE_MAX_BYTES + 1)).ok).toBe(false)
  })
})
