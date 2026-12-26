import { createServerFn } from "@tanstack/react-start"
import { asc } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { sermonSeries } from "#/db/schema"
import { checkSeriesImage, SERIES_IMAGE_MAX_BYTES } from "#/lib/series-image"
import { canManageSeries } from "#/permissions/serving-permissions"
import { requireServingManager } from "#/server/require-serving-manager"
import { requireServingViewer } from "#/server/require-serving-viewer"
import { removeSeriesImage, setSeriesImage } from "#/server/series-image"
import { fileUrl } from "#/server/storage"

const Id = v.pipe(v.string(), v.uuid())

/** Every sermon series, and whether the user may change their images. */
export const listSeries = createServerFn({ method: "GET" })
  .middleware([requireServingViewer])
  .handler(async ({ context }) => {
    const rows = await db
      .select({
        id: sermonSeries.id,
        title: sermonSeries.title,
        description: sermonSeries.description,
        imageKey: sermonSeries.seriesImage,
      })
      .from(sermonSeries)
      .orderBy(asc(sermonSeries.title))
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

export const uploadSeriesImage = createServerFn({ method: "POST" })
  .middleware([requireServingManager])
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
  .middleware([requireServingManager])
  .validator(v.object({ seriesId: Id }))
  .handler(async ({ data, context }) => {
    await removeSeriesImage(data.seriesId, context.name)
  })
