import { asc, eq } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { calendarEvent } from "#/calendar"
import { service, serviceTeam, serviceTeamRole } from "#/db/schema"
import { SERVICE_BATCH_MAX, sastInstant, timesError } from "#/lib/service-dates"
import { lockTemplates, templateDetail, type Result } from "./templates.query"
import type { Tx } from "./transaction"

export type NewService = { date: string; startTime: string; endTime: string }

/** What is needed to choose dates for a template's next services, or null. */
export async function servicePlan<T extends Record<string, unknown>>(
  db: NodePgDatabase<T> | Tx,
  templateId: string,
) {
  const found = await templateDetail(db, templateId)
  if (!found) return null
  const starts = await db
    .select({ startsAt: calendarEvent.startsAt })
    .from(service)
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .where(eq(service.templateId, templateId))
    .orderBy(asc(calendarEvent.startsAt))
  const { title, frequency, repeatEvery, repeatUnit, occurrences, startTime, endTime } = found
  return {
    title,
    frequency,
    repeatEvery,
    repeatUnit,
    occurrences,
    startTime,
    endTime,
    lastStart: starts.at(-1)?.startsAt ?? null,
    /** When this template already has services. */
    taken: starts.map((row) => row.startsAt),
  }
}

/**
 * Makes services from a template: each gets a calendar event, and the template's teams and roles
 * with nobody in them. The template's people are only who can be picked later.
 */
export async function createServices(
  tx: Tx,
  templateId: string,
  wanted: NewService[],
  by: string,
): Promise<Result> {
  await lockTemplates(tx)
  const source = await templateDetail(tx, templateId)
  if (!source) return { ok: false, error: "That template no longer exists. Reload the page." }
  if (!source.startTime || !source.endTime) {
    return { ok: false, error: "Set the template's start and end times first." }
  }
  const most =
    source.frequency === "once"
      ? 1
      : source.frequency === "fixed"
        ? (source.occurrences ?? 1)
        : SERVICE_BATCH_MAX
  if (wanted.length < 1 || wanted.length > most) {
    return { ok: false, error: `This template creates at most ${most} at a time.` }
  }
  for (const { startTime, endTime } of wanted) {
    const error = timesError(startTime, endTime)
    if (error) return { ok: false, error }
  }

  const audit = { createdBy: by, updatedBy: by }
  for (const { date, startTime, endTime } of wanted) {
    const [event] = await tx
      .insert(calendarEvent)
      .values({
        title: source.title,
        startsAt: sastInstant(date, startTime),
        endsAt: sastInstant(date, endTime),
        ...audit,
      })
      .returning({ id: calendarEvent.id })
    const [made] = await tx
      .insert(service)
      .values({ templateId, title: source.title, eventId: event.id, ...audit })
      .returning({ id: service.id })
    for (const [position, from] of source.teams.entries()) {
      const [newTeam] = await tx
        .insert(serviceTeam)
        .values({
          serviceId: made.id,
          name: from.name,
          description: from.description,
          position,
          ...audit,
        })
        .returning({ id: serviceTeam.id })
      // One at a time, so the roles keep their order.
      for (const role of from.roles) {
        await tx.insert(serviceTeamRole).values({
          teamId: newTeam.id,
          sourceRoleId: role.id,
          name: role.name,
          description: role.description,
          ...audit,
        })
      }
    }
  }
  return { ok: true }
}
