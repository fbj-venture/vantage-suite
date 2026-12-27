import { asc, eq, inArray, or, sql } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { calendarEvent } from "#/calendar"
import { service, serviceTeam, serviceTeamRole, template } from "#/db/schema"
import { sastTime } from "#/lib/service-rules"
import {
  copySchedule,
  SERVICE_BATCH_MAX,
  sastDate,
  sastInstant,
  timesError,
} from "#/lib/service-dates"
import { lockServices } from "./service-detail.query"
import { lockTemplates, templateDetail, type Result } from "./templates.query"
import type { Tx } from "./transaction"

export type NewService = { date: string; startTime: string; endTime: string }

/**
 * When services like this one already are: from the same template, or with the same title. Another
 * at one of these times would be a duplicate.
 */
async function takenStarts<T extends Record<string, unknown>>(
  db: NodePgDatabase<T> | Tx,
  templateId: string | null,
  title: string,
) {
  const sameTitle = sql`lower(${service.title}) = lower(${title})`
  const rows = await db
    .select({ startsAt: calendarEvent.startsAt })
    .from(service)
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .where(templateId ? or(eq(service.templateId, templateId), sameTitle) : sameTitle)
  return rows.map((row) => row.startsAt)
}

/** Why these cannot all be made without a duplicate, or null. */
async function duplicateError(
  tx: Tx,
  templateId: string | null,
  title: string,
  wanted: NewService[],
) {
  const taken = new Set((await takenStarts(tx, templateId, title)).map((start) => start.getTime()))
  for (const { date, startTime } of wanted) {
    const start = sastInstant(date, startTime).getTime()
    if (taken.has(start)) {
      return `There is already a ${title} service on ${date} at ${startTime}. None were created.`
    }
    taken.add(start)
  }
  return null
}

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
    taken: await takenStarts(db, templateId, title),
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
  // In this order everywhere both are taken.
  await lockTemplates(tx)
  await lockServices(tx)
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
  const duplicate = await duplicateError(tx, templateId, source.title, wanted)
  if (duplicate) return { ok: false, error: duplicate }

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

/** A service as something to copy, with its template's schedule, or null. */
async function copySource<T extends Record<string, unknown>>(
  db: NodePgDatabase<T> | Tx,
  serviceId: string,
) {
  const [found] = await db
    .select({
      templateId: service.templateId,
      title: service.title,
      notes: service.notes,
      startsAt: calendarEvent.startsAt,
      endsAt: calendarEvent.endsAt,
      frequency: template.frequency,
      repeatEvery: template.repeatEvery,
      repeatUnit: template.repeatUnit,
    })
    .from(service)
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .leftJoin(template, eq(template.id, service.templateId))
    .where(eq(service.id, serviceId))
  return found ?? null
}

/** What is needed to choose dates for copies of a service, or null. */
export async function serviceCopyPlan<T extends Record<string, unknown>>(
  db: NodePgDatabase<T> | Tx,
  serviceId: string,
) {
  const found = await copySource(db, serviceId)
  if (!found) return null
  const { templateId, title, startsAt, endsAt, frequency, repeatEvery, repeatUnit } = found
  return {
    title,
    ...copySchedule(
      sastDate(startsAt),
      frequency && repeatEvery && repeatUnit ? { frequency, repeatEvery, repeatUnit } : null,
      sastDate(new Date()),
    ),
    startTime: sastTime(startsAt),
    // An event may have no end; the form then asks for one.
    endTime: endsAt ? sastTime(endsAt) : "",
    taken: await takenStarts(db, templateId, title),
  }
}

/**
 * Makes services like an existing one: its title, notes, teams, roles and template, with nobody in
 * them and no sermon.
 */
export async function copyService(
  tx: Tx,
  serviceId: string,
  wanted: NewService[],
  by: string,
): Promise<Result> {
  // In this order everywhere both are taken.
  await lockTemplates(tx)
  await lockServices(tx)
  const source = await copySource(tx, serviceId)
  if (!source) return { ok: false, error: "That service no longer exists. Reload the page." }
  if (wanted.length < 1 || wanted.length > SERVICE_BATCH_MAX) {
    return {
      ok: false,
      error: `Between 1 and ${SERVICE_BATCH_MAX} services can be created at a time.`,
    }
  }
  for (const { startTime, endTime } of wanted) {
    const error = timesError(startTime, endTime)
    if (error) return { ok: false, error }
  }

  const duplicate = await duplicateError(tx, source.templateId, source.title, wanted)
  if (duplicate) return { ok: false, error: duplicate }

  const teams = await tx
    .select()
    .from(serviceTeam)
    .where(eq(serviceTeam.serviceId, serviceId))
    .orderBy(asc(serviceTeam.position), asc(serviceTeam.id))
  const teamIds = teams.map((team) => team.id)
  const roles = await tx
    .select()
    .from(serviceTeamRole)
    .where(inArray(serviceTeamRole.teamId, teamIds))
    .orderBy(asc(serviceTeamRole.id))

  const audit = { createdBy: by, updatedBy: by }
  const { templateId, title, notes } = source
  for (const { date, startTime, endTime } of wanted) {
    const [event] = await tx
      .insert(calendarEvent)
      .values({
        title,
        startsAt: sastInstant(date, startTime),
        endsAt: sastInstant(date, endTime),
        ...audit,
      })
      .returning({ id: calendarEvent.id })
    const [made] = await tx
      .insert(service)
      .values({ templateId, title, notes, eventId: event.id, ...audit })
      .returning({ id: service.id })
    for (const { id, name, description, position } of teams) {
      const [newTeam] = await tx
        .insert(serviceTeam)
        .values({ serviceId: made.id, name, description, position, ...audit })
        .returning({ id: serviceTeam.id })
      // One at a time, so the roles keep their order.
      for (const role of roles.filter((role) => role.teamId === id)) {
        await tx.insert(serviceTeamRole).values({
          teamId: newTeam.id,
          sourceRoleId: role.sourceRoleId,
          name: role.name,
          description: role.description,
          ...audit,
        })
      }
    }
  }
  return { ok: true }
}
