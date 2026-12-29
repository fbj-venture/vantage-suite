import { eq } from "drizzle-orm"

import { db } from "#/db"
import { person } from "#/db/schema"
import { discard } from "./series-image"
import { uploadFile } from "./storage"

/* A person's photo: the file is in storage, its key and a thumbnail are on the person. */

type Columns = { photoKey: string | null; photoThumbnail: string | null }

/** Records the photo and returns the key the person had, or throws if they have gone. */
const swapPhoto = (personId: string, photo: Columns, by: string) =>
  db.transaction(async (tx) => {
    const [row] = await tx
      .select({ key: person.photoKey })
      .from(person)
      .where(eq(person.id, personId))
      .for("update")
    if (!row) throw new Error("That person no longer exists")
    await tx
      .update(person)
      .set({ ...photo, updatedAt: new Date(), updatedBy: by })
      .where(eq(person.id, personId))
    return row.key
  })

/**
 * Stores a checked photo and gives it to the person, replacing any they had. Every upload has its
 * own key, so a link to the old picture never shows the new one.
 */
export async function setPersonPhoto(
  personId: string,
  data: Uint8Array,
  image: { type: string; extension: string },
  thumbnail: string,
  by: string,
) {
  const key = `people/${personId}/${crypto.randomUUID()}.${image.extension}`
  await uploadFile(key, data, image.type)
  let old: string | null
  try {
    old = await swapPhoto(personId, { photoKey: key, photoThumbnail: thumbnail }, by)
  } catch (error) {
    await discard(key)
    throw error
  }
  if (old) await discard(old)
}

export async function removePersonPhoto(personId: string, by: string) {
  const old = await swapPhoto(personId, { photoKey: null, photoThumbnail: null }, by)
  if (old) await discard(old)
}
