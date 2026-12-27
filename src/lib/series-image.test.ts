import { describe, expect, it } from "vite-plus/test"

import { checkSeriesImage, fitTo16by9, SERIES_IMAGE_MAX_BYTES } from "./series-image"

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

const bytes = (head: number[], length = 64) => {
  const data = new Uint8Array(length)
  data.set(head)
  return data
}

const u16 = (n: number) => [n >> 8, n & 255]
const u32 = (n: number) => [...u16(n >>> 16), ...u16(n & 0xffff)]
const u24le = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255]
const text = (s: string) => [...Buffer.from(s)]

// The smallest headers that say how big a picture is.
const png = (width: number, height: number, length = 64) =>
  bytes([...PNG, ...u32(13), ...text("IHDR"), ...u32(width), ...u32(height), 8, 6, 0, 0, 0], length)

/** `orientation` is the EXIF one a camera writes: 6 means the picture is shown on its side. */
const jpeg = (width: number, height: number, orientation?: number) => {
  const jfif = [0xff, 0xe0, ...u16(16), ...text("JFIF"), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]
  // One EXIF entry, the orientation (tag 0x0112), in big-endian ("MM") TIFF form.
  const tag = [...u16(0x0112), ...u16(3), ...u32(1), ...u16(orientation ?? 1), 0, 0]
  const tiff = [...text("MM"), 0, 42, ...u32(8), ...u16(1), ...tag, ...u32(0)]
  const rotated = [0xff, 0xe1, ...u16(34), ...text("Exif"), 0, 0, ...tiff]
  const exif = orientation ? rotated : jfif
  const frame = [0xff, 0xc0, ...u16(17), 8, ...u16(height), ...u16(width), 3, 1, 34, 0, 2, 17, 1]
  return bytes([0xff, 0xd8, ...exif, ...frame, 3, 17, 1, 0xff, 0xd9], 128)
}

const webp = (width: number, height: number) => {
  const size = [...u24le(width - 1), ...u24le(height - 1)]
  const chunk = [...text("VP8X"), 10, 0, 0, 0, 0, 0, 0, 0, ...size]
  return bytes([...text("RIFF"), 22, 0, 0, 0, ...text("WEBP"), ...chunk])
}

describe("checkSeriesImage", () => {
  it.each([
    { name: "a.png", data: png(1920, 1080), type: "image/png", extension: "png" },
    { name: "a.jpg", data: jpeg(1920, 1080), type: "image/jpeg", extension: "jpg" },
    { name: "A.JPEG", data: jpeg(1920, 1080), type: "image/jpeg", extension: "jpg" },
    { name: "a.webp", data: webp(1920, 1080), type: "image/webp", extension: "webp" },
  ])("accepts $name", ({ name, data, type, extension }) => {
    expect(checkSeriesImage(name, data)).toEqual({ ok: true, type, extension })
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
    expect(checkSeriesImage("a.png", png(1920, 1080, SERIES_IMAGE_MAX_BYTES)).ok).toBe(true)
    expect(checkSeriesImage("a.png", png(1920, 1080, SERIES_IMAGE_MAX_BYTES + 1)).ok).toBe(false)
  })

  it.each([
    [1280, 720],
    [4096, 4096],
    [1400, 1400],
  ])("accepts a picture of %i × %i", (width, height) => {
    expect(checkSeriesImage("a.png", png(width, height)).ok).toBe(true)
  })

  it.each([
    [1279, 720],
    [1280, 719],
    [900, 1600],
  ])("rejects %i × %i as too small", (width, height) => {
    expect(checkSeriesImage("a.png", png(width, height))).toEqual({
      ok: false,
      error: `The image is ${width} × ${height}. It must be at least 1280 × 720.`,
    })
  })

  it("rejects a picture with a side over 4096", () => {
    expect(checkSeriesImage("a.png", png(4097, 2000))).toEqual({
      ok: false,
      error: "The image is 4097 × 2000. Neither side may be more than 4096.",
    })
  })

  it("measures a photo the way it is shown, not the way it is stored", () => {
    expect(checkSeriesImage("a.jpg", jpeg(1920, 1080, 1)).ok).toBe(true)
    expect(checkSeriesImage("a.jpg", jpeg(1920, 1080, 6))).toMatchObject({ ok: false })
    expect(checkSeriesImage("a.jpg", jpeg(720, 1280, 6)).ok).toBe(true)
  })

  it("rejects a picture whose size cannot be read", () => {
    expect(checkSeriesImage("a.png", bytes(PNG))).toMatchObject({ ok: false })
  })
})

describe("fitTo16by9", () => {
  it("leaves a 16:9 picture whole", () => {
    expect(fitTo16by9(1920, 1080)).toEqual({
      crop: { x: 0, y: 0, width: 1920, height: 1080 },
      width: 1920,
      height: 1080,
    })
  })

  it("trims the sides of a wider picture equally", () => {
    expect(fitTo16by9(2400, 900).crop).toEqual({ x: 400, y: 0, width: 1600, height: 900 })
  })

  it("trims the top and bottom of a taller picture equally", () => {
    expect(fitTo16by9(1600, 1600).crop).toEqual({ x: 0, y: 350, width: 1600, height: 900 })
  })

  it("scales a large picture down to 1920 × 1080", () => {
    expect(fitTo16by9(6000, 4000)).toMatchObject({ width: 1920, height: 1080 })
  })

  it("enlarges a small picture to 1280 × 720", () => {
    expect(fitTo16by9(1200, 1200)).toMatchObject({ width: 1280, height: 720 })
    // The crop is rounded to 100 × 56, which must not leave the result short.
    expect(fitTo16by9(100, 100)).toMatchObject({ width: 1280, height: 720 })
  })
})
