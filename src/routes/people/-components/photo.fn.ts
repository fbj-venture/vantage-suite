import { createServerFn } from "@tanstack/react-start"
import * as v from "valibot"

import {
  checkPhoto,
  checkThumbnail,
  PHOTO_MAX_BYTES,
  THUMBNAIL_MAX_BYTES,
} from "#/lib/person-photo"
import { assertCan, canEditPhoto, type PeopleAbility } from "#/permissions/people-permissions"
import { isOwnPerson } from "#/server/own-person"
import { removePersonPhoto, setPersonPhoto } from "#/server/person-photo"
import { requirePeopleViewer } from "#/server/require-people-viewer"

const Id = v.pipe(v.string(), v.uuid())

async function assertCanEditPhotoOf(ability: PeopleAbility, userId: string, personId: string) {
  const own = await isOwnPerson(userId, personId)
  assertCan(ability, (a) => canEditPhoto(a, own))
}

export const uploadPersonPhoto = createServerFn({ method: "POST" })
  .middleware([requirePeopleViewer])
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error("Expected a file upload")
    const photo = data.get("photo")
    const thumbnail = data.get("thumbnail")
    // Refused on size before either is read into memory.
    if (!(photo instanceof File) || photo.size > PHOTO_MAX_BYTES) throw new Error("Choose a photo")
    if (!(thumbnail instanceof File) || thumbnail.size > THUMBNAIL_MAX_BYTES) {
      throw new Error("The thumbnail is missing")
    }
    return { personId: v.parse(Id, data.get("personId")), photo, thumbnail }
  })
  .handler(async ({ data, context }) => {
    await assertCanEditPhotoOf(context.ability, context.person.id, data.personId)
    const bytes = new Uint8Array(await data.photo.arrayBuffer())
    const small = new Uint8Array(await data.thumbnail.arrayBuffer())
    const image = checkPhoto(data.photo.name, bytes)
    if (!image.ok) return image
    const thumbnail = checkThumbnail(data.thumbnail.name, small)
    if (!thumbnail.ok) return thumbnail
    await setPersonPhoto(
      data.personId,
      bytes,
      image,
      `data:${thumbnail.type};base64,${Buffer.from(small).toString("base64")}`,
      context.person.name,
    )
    return { ok: true as const }
  })

export const deletePersonPhoto = createServerFn({ method: "POST" })
  .middleware([requirePeopleViewer])
  .validator(v.object({ personId: Id }))
  .handler(async ({ data, context }) => {
    await assertCanEditPhotoOf(context.ability, context.person.id, data.personId)
    await removePersonPhoto(data.personId, context.person.name)
    return { ok: true as const }
  })
