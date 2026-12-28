import { createServerFn } from "@tanstack/react-start"
import * as v from "valibot"

import { db } from "#/db"
import { SERVICE_BATCH_MAX } from "#/lib/service-dates"
import {
  copyService,
  createServices,
  serviceCopyPlan,
  servicePlan,
} from "#/server/create-services.query"
import { requireScheduler } from "#/server/require-scheduler"
import { requireTemplateEditor } from "#/server/require-template-editor"

const Id = v.pipe(v.string(), v.uuid())
const Time = v.pipe(v.string(), v.isoTime())
const Services = v.pipe(
  v.array(v.object({ date: v.pipe(v.string(), v.isoDate()), startTime: Time, endTime: Time })),
  v.minLength(1),
  v.maxLength(SERVICE_BATCH_MAX),
)

/** What is needed to choose dates for a template's next services, or null. */
export const getServicePlan = createServerFn({ method: "GET" })
  .middleware([requireTemplateEditor, requireScheduler])
  .validator(v.object({ templateId: Id }))
  .handler(({ data }) => servicePlan(db, data.templateId))

export const createTemplateServices = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor, requireScheduler])
  .validator(v.object({ templateId: Id, services: Services }))
  .handler(({ data, context }) =>
    db.transaction((tx) => createServices(tx, data.templateId, data.services, context.name)),
  )

/** What is needed to choose dates for copies of a service, or null. */
export const getServiceCopyPlan = createServerFn({ method: "GET" })
  .middleware([requireScheduler])
  .validator(v.object({ serviceId: Id }))
  .handler(({ data }) => serviceCopyPlan(db, data.serviceId))

export const createServiceCopies = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(v.object({ serviceId: Id, services: Services }))
  .handler(({ data, context }) =>
    db.transaction((tx) => copyService(tx, data.serviceId, data.services, context.name)),
  )
