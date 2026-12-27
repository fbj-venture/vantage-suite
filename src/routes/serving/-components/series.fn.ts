import { createServerFn } from "@tanstack/react-start"
import * as v from "valibot"

import { db } from "#/db"
import { checkSeriesImage, SERIES_IMAGE_MAX_BYTES } from "#/lib/series-image"
import { SERIES_TEXT_MAX, SERIES_TITLE_MAX } from "#/lib/series-rules"
import { tidyName } from "#/lib/template-rules"
import { canManageSeries } from "#/permissions/serving-permissions"
import { requireScheduler } from "#/server/require-scheduler"
import { requireServingViewer } from "#/server/require-serving-viewer"
import { discard, removeSeriesImage, setSeriesImage } from "#/server/series-image"
import * as series from "#/server/series.query"
import { fileUrl } from "#/server/storage"

const Id = v.pipe(v.string(), v.uuid())

const Details = v.object({
  title: v.pipe(
    v.string(),
    v.transform(tidyName),
    v.minLength(1, "A title is needed."),
    v.maxLength(SERIES_TITLE_MAX),
  ),
  description: v.pipe(
    v.string(),
    v.trim(),
    v.maxLength(SERIES_TEXT_MAX),
    v.transform((text) => text || null),
  ),
})

/** Every sermon series with its services, and whether the user may change them. */
export const listSeries = createServerFn({ method: "GET" })
  .middleware([requireServingViewer])
  .handler(async ({ context }) => {
    const rows = await series.seriesWithServices(db)
    return {
      canManage: canManageSeries(context.ability),
      series: await Promise.all(
        rows.map(async ({ imageKey, ...rest }) => ({
          ...rest,
          imageUrl: imageKey ? await fileUrl(imageKey) : null,
        })),
      ),
    }
  })

/** Creates a series, or with an `id` changes that one. */
export const saveSeries = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(v.object({ id: v.optional(Id), ...Details.entries }))
  .handler(({ data: { id, ...details }, context }) =>
    db.transaction((tx) =>
      id
        ? series.updateSeries(tx, id, details, context.name)
        : series.createSeries(tx, details, context.name),
    ),
  )

export const deleteSeries = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(v.object({ seriesId: Id }))
  .handler(async ({ data }) => {
    const result = await db.transaction((tx) => series.deleteSeries(tx, data.seriesId))
    if (!result.ok) return result
    if (result.imageKey) await discard(result.imageKey)
    return { ok: true as const }
  })

export const uploadSeriesImage = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error("Expected a file upload")
    const file = data.get("file")
    // Refused on size before the file is read into memory.
    if (!(file instanceof File) || file.size > SERIES_IMAGE_MAX_BYTES) {
      throw new Error("Choose an image of 5 MB or smaller")
    }
    return { seriesId: v.parse(Id, data.get("seriesId")), file }
  })
  .handler(async ({ data, context }) => {
    const bytes = new Uint8Array(await data.file.arrayBuffer())
    const image = checkSeriesImage(data.file.name, bytes)
    if (!image.ok) return image
    await setSeriesImage(data.seriesId, bytes, image, context.name)
    return { ok: true as const }
  })

export const deleteSeriesImage = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(v.object({ seriesId: Id }))
  .handler(async ({ data, context }) => {
    await removeSeriesImage(data.seriesId, context.name)
  })
