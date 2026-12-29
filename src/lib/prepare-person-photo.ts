/**
 * Makes a chosen file into a person's photo and thumbnail, in the browser: cropped square about its
 * middle and resized. The server checks both again.
 */
import { checkPhoto, checkThumbnail, fitSquare, THUMBNAIL_SIDE } from "./person-photo"

/** Larger files are refused without being opened. */
const SOURCE_MAX_BYTES = 40 * 1024 * 1024

type Prepared = { ok: true; photo: File; thumbnail: File } | { ok: false; error: string }

const fail = (error: string): Prepared => ({ ok: false, error })

export async function preparePersonPhoto(file: File): Promise<Prepared> {
  if (file.size > SOURCE_MAX_BYTES) return fail("That file is too large to use.")
  let picture: ImageBitmap
  try {
    // Turned the way a camera says it should be shown.
    picture = await createImageBitmap(file, { imageOrientation: "from-image" })
  } catch {
    return fail("Choose a JPEG, PNG or WebP image.")
  }
  try {
    const { x, y, crop, side } = fitSquare(picture.width, picture.height)
    const draw = async (size: number, name: string) => {
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = size
      const context = canvas.getContext("2d")
      if (!context) return null
      context.drawImage(picture, x, y, crop, crop, 0, 0, size, size)
      // A browser that cannot write WebP gives a PNG instead.
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.85))
      if (!blob) return null
      return new File([blob], `${name}.${blob.type.split("/")[1]}`, { type: blob.type })
    }
    const photo = await draw(side, "photo")
    const thumbnail = await draw(THUMBNAIL_SIDE, "thumbnail")
    if (!photo || !thumbnail) return fail("This browser cannot resize the image.")
    for (const [check, made] of [
      [checkPhoto, photo],
      [checkThumbnail, thumbnail],
    ] as const) {
      const result = check(made.name, new Uint8Array(await made.arrayBuffer()))
      if (!result.ok) return fail(result.error)
    }
    return { ok: true, photo, thumbnail }
  } finally {
    picture.close()
  }
}
