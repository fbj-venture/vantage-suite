/**
 * Makes a chosen file into a series image, in the browser: a picture of another shape is cropped to
 * 16:9 about its middle, and one that is too big or too small is resized. The server checks the
 * result again.
 */
import {
  checkSeriesImage,
  fitTo16by9,
  SERIES_IMAGE_MAX_BYTES,
  SERIES_IMAGE_MAX_SIDE,
  SERIES_IMAGE_MIN_HEIGHT,
  SERIES_IMAGE_MIN_WIDTH,
} from "./series-image"

/** Larger files are refused without being opened. */
const SOURCE_MAX_BYTES = 40 * 1024 * 1024

type Prepared = { ok: true; file: File } | { ok: false; error: string }

const fail = (error: string): Prepared => ({ ok: false, error })

export async function prepareSeriesImage(file: File): Promise<Prepared> {
  if (file.size > SOURCE_MAX_BYTES) return fail("That file is too large to use.")
  let picture: ImageBitmap
  try {
    // Turned the way a camera says it should be shown.
    picture = await createImageBitmap(file, { imageOrientation: "from-image" })
  } catch {
    return fail("Choose a JPEG, PNG or WebP image.")
  }
  try {
    const { width, height } = picture
    const fitted = fitTo16by9(width, height)
    const { crop } = fitted
    // Rounding can leave a 16:9 picture a pixel out.
    const shaped = width - crop.width <= 1 && height - crop.height <= 1
    const sized =
      width >= SERIES_IMAGE_MIN_WIDTH &&
      height >= SERIES_IMAGE_MIN_HEIGHT &&
      Math.max(width, height) <= SERIES_IMAGE_MAX_SIDE &&
      file.size <= SERIES_IMAGE_MAX_BYTES
    if (shaped && sized) return checked(file)

    const canvas = document.createElement("canvas")
    canvas.width = fitted.width
    canvas.height = fitted.height
    const context = canvas.getContext("2d")
    if (!context) return fail("This browser cannot resize the image.")
    context.drawImage(
      picture,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      0,
      0,
      fitted.width,
      fitted.height,
    )
    // WebP keeps any transparency. A browser that cannot write it gives a PNG instead.
    const wanted = file.type === "image/jpeg" ? "image/jpeg" : "image/webp"
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, wanted, 0.9))
    if (!blob) return fail("The image could not be resized.")
    const extension = blob.type === "image/jpeg" ? "jpg" : blob.type.split("/")[1]
    const name = `${file.name.replace(/\.[^.]*$/, "")}.${extension}`
    return checked(new File([blob], name, { type: blob.type }))
  } finally {
    picture.close()
  }
}

/** The same check the server makes. */
async function checked(file: File): Promise<Prepared> {
  const check = checkSeriesImage(file.name, new Uint8Array(await file.arrayBuffer()))
  return check.ok ? { ok: true, file } : fail(check.error)
}
