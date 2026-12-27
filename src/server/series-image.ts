import { eq } from "drizzle-orm"

import { db } from "#/db"
import { sermonSeries } from "#/db/schema"
import { deleteFile, uploadFile } from "./storage"

/** Removes a file nothing points at any more. A failure leaves a stray file, so it is only logged. */
export const discard = (key: string) =>
  deleteFile(key).catch((error: unknown) => console.error(`Could not delete ${key}`, error))

/** Points a series at `key` (null for none) and returns the key it had, or throws if it has gone. */
const swapKey = (seriesId: string, key: string | null, by: string) =>
  db.transaction(async (tx) => {
    const [row] = await tx
      .select({ key: sermonSeries.seriesImage })
      .from(sermonSeries)
      .where(eq(sermonSeries.id, seriesId))
      .for("update")
    if (!row) throw new Error("That series no longer exists")
    await tx
      .update(sermonSeries)
      .set({ seriesImage: key, updatedBy: by })
      .where(eq(sermonSeries.id, seriesId))
    return row.key
  })

/**
 * Stores a checked image and gives it to the series, replacing any it had. Every upload has its
 * own key, so a link to the old picture never shows the new one.
 */
export async function setSeriesImage(
  seriesId: string,
  data: Uint8Array,
  image: { type: string; extension: string },
  by: string,
) {
  const key = `series/${seriesId}/${crypto.randomUUID()}.${image.extension}`
  await uploadFile(key, data, image.type)
  let old: string | null
  try {
    old = await swapKey(seriesId, key, by)
  } catch (error) {
    await discard(key)
    throw error
  }
  if (old) await discard(old)
}

export async function removeSeriesImage(seriesId: string, by: string) {
  const old = await swapKey(seriesId, null, by)
  if (old) await discard(old)
}
