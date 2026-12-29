/* Rules for a person's photo and its thumbnail, shared by the browser and the server. */
import { imageKind, shownSize } from "./series-image"

export const PHOTO_MAX_BYTES = 2 * 1024 * 1024
export const PHOTO_MAX_SIDE = 800
export const THUMBNAIL_SIDE = 128
/** The thumbnail is held in the person's row, so it is kept small. */
export const THUMBNAIL_MAX_BYTES = 64 * 1024

/** A square picture of an allowed type, weight and size, or why not. */
function checkSquare(
  name: string,
  data: Uint8Array,
  limits: { bytes: number; least: number; most: number },
) {
  const refuse = (error: string) => ({ ok: false as const, error })
  if (data.length === 0) return refuse("The file is empty.")
  if (data.length > limits.bytes) return refuse("The image is too large.")
  const found = imageKind(name, data)
  if (!found) return refuse("Choose a JPEG, PNG or WebP image.")
  const size = shownSize(data)
  if (!size) return refuse("The image could not be read.")
  // Rounding can leave a square a pixel out.
  if (Math.abs(size.width - size.height) > 1) return refuse("The image must be square.")
  if (Math.min(size.width, size.height) < limits.least) {
    return refuse(`The image must be at least ${limits.least} × ${limits.least}.`)
  }
  if (Math.max(size.width, size.height) > limits.most) {
    return refuse(`The image may be no more than ${limits.most} × ${limits.most}.`)
  }
  return { ok: true as const, ...found }
}

export const checkPhoto = (name: string, data: Uint8Array) =>
  checkSquare(name, data, { bytes: PHOTO_MAX_BYTES, least: THUMBNAIL_SIDE, most: PHOTO_MAX_SIDE })

export const checkThumbnail = (name: string, data: Uint8Array) =>
  checkSquare(name, data, {
    bytes: THUMBNAIL_MAX_BYTES,
    least: THUMBNAIL_SIDE,
    most: THUMBNAIL_SIDE,
  })

/** The middle square of a picture, and the side to save it at. */
export function fitSquare(width: number, height: number) {
  const crop = Math.min(width, height)
  return {
    x: Math.round((width - crop) / 2),
    y: Math.round((height - crop) / 2),
    crop,
    side: Math.min(crop, PHOTO_MAX_SIDE),
  }
}
