/** Largest series image accepted. */
export const SERIES_IMAGE_MAX_BYTES = 5 * 1024 * 1024

/** For the file picker. No SVG: it can carry scripts. */
export const SERIES_IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"

const startsWith = (data: Uint8Array, bytes: number[], at = 0) =>
  bytes.every((byte, i) => data[at + i] === byte)

const TYPES = [
  {
    type: "image/jpeg",
    extension: "jpg",
    names: ["jpg", "jpeg"],
    is: (d: Uint8Array) => startsWith(d, [0xff, 0xd8, 0xff]),
  },
  {
    type: "image/png",
    extension: "png",
    names: ["png"],
    is: (d: Uint8Array) => startsWith(d, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  {
    type: "image/webp",
    extension: "webp",
    names: ["webp"],
    is: (d: Uint8Array) =>
      startsWith(d, [0x52, 0x49, 0x46, 0x46]) && startsWith(d, [0x57, 0x45, 0x42, 0x50], 8), // RIFF…WEBP,
  },
] as const

export type SeriesImageCheck =
  | { ok: true; type: string; extension: string }
  | { ok: false; error: string }

/**
 * Whether a file may be a series image, judged by its size, its first bytes and its name, which
 * must agree. The type the browser claims is not trusted.
 */
export function checkSeriesImage(name: string, data: Uint8Array): SeriesImageCheck {
  if (data.length === 0) return { ok: false, error: "The file is empty." }
  if (data.length > SERIES_IMAGE_MAX_BYTES) {
    return { ok: false, error: "The image must be 5 MB or smaller." }
  }
  const found = TYPES.find((t) => t.is(data))
  const extension = name.includes(".") ? name.split(".").pop()!.toLowerCase() : ""
  if (!found || !(found.names as readonly string[]).includes(extension)) {
    return { ok: false, error: "Choose a JPEG, PNG or WebP image." }
  }
  return { ok: true, type: found.type, extension: found.extension }
}
