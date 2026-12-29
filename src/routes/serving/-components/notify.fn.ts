import { createServerFn } from "@tanstack/react-start"
import * as v from "valibot"

import { db } from "#/db"
import { isPastService } from "#/lib/service-rules"
import { requireEditor } from "#/server/require-editor"
import { acceptAssignment, notificationPlan, sendNotifications } from "#/server/notify.query"
import { unlessPast } from "#/server/past-service"
import { sendDeps } from "#/server/notify-send"

const Input = v.object({ serviceId: v.pipe(v.string(), v.uuid()) })

/** Who the Notify button would email now. */
export const getNotifyPreview = createServerFn({ method: "GET" })
  .middleware([requireEditor])
  .validator(Input)
  .handler(async ({ data }) => {
    const plan = await notificationPlan(db, data.serviceId)
    if (!plan) return null
    return {
      unreachable: plan.unreachable,
      emails: plan.emails.map(({ recipientId, recipientName, to, account, lines }) => ({
        recipientId,
        recipientName,
        to,
        account,
        lines: lines.map(({ name, team, role, why }) => ({ name, team, role, why })),
      })),
    }
  })

// One send at a time for each service, so two presses cannot email people twice. Per process.
const sending = new Set<string>()

export const sendServiceNotifications = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(
    v.object({
      ...Input.entries,
      // Those ticked in the preview, so nobody added since is emailed unseen.
      recipientIds: v.pipe(v.array(v.pipe(v.string(), v.uuid())), v.maxLength(1000)),
    }),
  )
  .handler(async ({ data: { serviceId, recipientIds }, context }) => {
    if (sending.has(serviceId)) return { ok: false as const, error: "They are being sent now." }
    sending.add(serviceId)
    try {
      const plan = await notificationPlan(db, serviceId)
      if (!plan) return { ok: false as const, error: "That no longer exists. Reload the page." }
      if (isPastService(plan.service.startsAt, new Date())) {
        return { ok: false as const, error: "This service has passed." }
      }
      const result = await sendNotifications(db, serviceId, context.name, sendDeps, recipientIds)
      return { ok: true as const, sent: result?.sent ?? 0, failed: result?.failed ?? [] }
    } finally {
      sending.delete(serviceId)
    }
  })

/** Sends the email covering one person again, to them or to whoever hears for them. */
export const resendNotification = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ ...Input.entries, personId: v.pipe(v.string(), v.uuid()) }))
  .handler(async ({ data: { serviceId, personId }, context }) => {
    if (sending.has(serviceId)) return { ok: false as const, error: "They are being sent now." }
    sending.add(serviceId)
    try {
      const plan = await notificationPlan(db, serviceId)
      if (!plan) return { ok: false as const, error: "That no longer exists. Reload the page." }
      if (isPastService(plan.service.startsAt, new Date())) {
        return { ok: false as const, error: "This service has passed." }
      }
      const result = await sendNotifications(
        db,
        serviceId,
        context.name,
        sendDeps,
        undefined,
        personId,
      )
      if (result?.sent) return { ok: true as const }
      return { ok: false as const, error: "The email could not be sent." }
    } finally {
      sending.delete(serviceId)
    }
  })

export const acceptForPerson = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ assignmentId: v.pipe(v.string(), v.uuid()) }))
  .handler(({ data, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { assignment: data.assignmentId }, context.maySchedule, () =>
        acceptAssignment(tx, data.assignmentId, context.name),
      ),
    ),
  )
