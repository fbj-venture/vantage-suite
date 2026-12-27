import { createServerFn } from "@tanstack/react-start"
import * as v from "valibot"

import { db } from "#/db"
import { SERVICE_BATCH_MAX } from "#/lib/service-dates"
import { createServices, servicePlan } from "#/server/create-services.query"
import { requireScheduler } from "#/server/require-scheduler"

const Id = v.pipe(v.string(), v.uuid())
const Time = v.pipe(v.string(), v.isoTime())

/** What is needed to choose dates for a template's next services, or null. */
export const getServicePlan = createServerFn({ method: "GET" })
  .middleware([requireScheduler])
  .validator(v.object({ templateId: Id }))
  .handler(({ data }) => servicePlan(db, data.templateId))

export const createTemplateServices = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(
    v.object({
      templateId: Id,
      services: v.pipe(
        v.array(
          v.object({ date: v.pipe(v.string(), v.isoDate()), startTime: Time, endTime: Time }),
        ),
        v.minLength(1),
        v.maxLength(SERVICE_BATCH_MAX),
      ),
    }),
  )
  .handler(({ data, context }) =>
    db.transaction((tx) => createServices(tx, data.templateId, data.services, context.name)),
  )
