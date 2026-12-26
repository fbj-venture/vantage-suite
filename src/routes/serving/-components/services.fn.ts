import { createServerFn } from "@tanstack/react-start"
import * as v from "valibot"

import { db } from "#/db"
import { upcomingWindow } from "#/lib/service-schedule"
import { requireServingViewer } from "#/server/require-serving-viewer"
import { serviceByIdQuery, upcomingServicesQuery } from "#/server/services.query"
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

/** One service, or null when there is none with that id. */
export const getService = createServerFn({ method: "GET" })
  .middleware([requireServingViewer])
  .validator(v.object({ serviceId: v.pipe(v.string(), v.uuid()) }))
  .handler(async ({ data }) => {
    const [found] = await serviceByIdQuery(db, data.serviceId)
    return found ?? null
  })

export type ServiceSummary = Awaited<ReturnType<typeof listUpcomingServices>>[number]
