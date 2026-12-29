import { imageSize } from "image-size"

/** Largest series image accepted. */
export const SERIES_IMAGE_MAX_BYTES = 5 * 1024 * 1024

/** Smallest a series image may be, as shown: anything less looks soft as a banner. */
export const SERIES_IMAGE_MIN_WIDTH = 1280
export const SERIES_IMAGE_MIN_HEIGHT = 720
/** The longest either side may be. */
export const SERIES_IMAGE_MAX_SIDE = 4096

/** The widest a picture is saved at when it has to be cropped or resized. */
const FITTED_MAX_WIDTH = 1920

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

/** The width and height a picture is shown at, or null if its header does not say. */
export function shownSize(data: Uint8Array) {
  try {
    const { width, height, orientation = 1 } = imageSize(data)
    if (!width || !height) return null
    // EXIF orientations from 5 up turn the picture on its side.
    return orientation >= 5 ? { width: height, height: width } : { width, height }
  } catch {
    return null
  }
}

/** The kind of picture, judged by its first bytes and its name, which must agree; or null. */
export function imageKind(name: string, data: Uint8Array) {
  const found = TYPES.find((t) => t.is(data))
  const extension = name.includes(".") ? name.split(".").pop()!.toLowerCase() : ""
  if (!found || !(found.names as readonly string[]).includes(extension)) return null
  return { type: found.type, extension: found.extension }
}

/**
 * Whether a file may be a series image, judged by its size in bytes and pixels, its first bytes
 * and its name, which must agree. The type the browser claims is not trusted.
 */
export function checkSeriesImage(name: string, data: Uint8Array): SeriesImageCheck {
  if (data.length === 0) return { ok: false, error: "The file is empty." }
  if (data.length > SERIES_IMAGE_MAX_BYTES) {
    return { ok: false, error: "The image must be 5 MB or smaller." }
  }
  const found = imageKind(name, data)
  if (!found) return { ok: false, error: "Choose a JPEG, PNG or WebP image." }
  const size = shownSize(data)
  if (!size) return { ok: false, error: "The image could not be read." }
  const is = `The image is ${size.width} × ${size.height}.`
  if (size.width < SERIES_IMAGE_MIN_WIDTH || size.height < SERIES_IMAGE_MIN_HEIGHT) {
    const least = `${SERIES_IMAGE_MIN_WIDTH} × ${SERIES_IMAGE_MIN_HEIGHT}`
    return { ok: false, error: `${is} It must be at least ${least}.` }
  }
  if (Math.max(size.width, size.height) > SERIES_IMAGE_MAX_SIDE) {
    return { ok: false, error: `${is} Neither side may be more than ${SERIES_IMAGE_MAX_SIDE}.` }
  }
  return { ok: true, type: found.type, extension: found.extension }
}

/**
 * The middle of a picture that is 16:9, as `crop`, and the size to save it at: the crop's own,
 * brought within 1280 × 720 and 1920 × 1080.
 */
export function fitTo16by9(width: number, height: number) {
  const wide = width * 9 > height * 16
  const crop = {
    width: wide ? Math.round((height * 16) / 9) : width,
    height: wide ? height : Math.round((width * 9) / 16),
  }
  const saved = Math.min(Math.max(crop.width, SERIES_IMAGE_MIN_WIDTH), FITTED_MAX_WIDTH)
  return {
    crop: {
      x: Math.round((width - crop.width) / 2),
      y: Math.round((height - crop.height) / 2),
      ...crop,
    },
    width: saved,
    height: Math.round((saved * 9) / 16),
  }
}
