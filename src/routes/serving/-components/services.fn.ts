import { createServerFn } from "@tanstack/react-start"

import { db } from "#/db"
import { upcomingWindow } from "#/lib/service-schedule"
import { requireServingViewer } from "#/server/require-serving-viewer"
import { upcomingServicesQuery } from "#/server/services.query"
import { fileUrl } from "#/server/storage"

/** Every service from the start of today to a year ahead. */
export const listUpcomingServices = createServerFn({ method: "GET" })
  .middleware([requireServingViewer])
  .handler(async () => {
    const { from, to } = upcomingWindow(new Date())
    const rows = await upcomingServicesQuery(db, from, to)
    // One link for each image, however many services share it.
    const urls = new Map<string, Promise<string>>()
    const linkTo = (key: string) => urls.get(key) ?? urls.set(key, fileUrl(key)).get(key)!
    return Promise.all(
      rows.map(async ({ imageKey, ...rest }) => ({
        ...rest,
        imageUrl: imageKey ? await linkTo(imageKey) : null,
      })),
    )
  })

export type ServiceSummary = Awaited<ReturnType<typeof listUpcomingServices>>[number]
