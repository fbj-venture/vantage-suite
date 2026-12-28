import { and, asc, eq, gte, inArray, lt, ne, sql } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { calendarEvent } from "#/calendar"
import {
  person,
  sermonSeries,
  service,
  serviceTeam,
  serviceTeamPerson,
  serviceTeamRole,
  teamPerson,
} from "#/db/schema"
import { shortName } from "#/lib/person-format"
import { sastInstant, timesError } from "#/lib/service-dates"
import { isPastService, sastDay } from "#/lib/service-rules"
import { DEFAULT_ROLE_NAME } from "#/lib/template-rules"
import { unavailableOn } from "./blockout.query"
import type { Result } from "./templates.query"
import type { Tx } from "./transaction"

/*
 * Reading and changing one service and its roster. Callers check permissions. Every change takes a
 * lock, so checks such as "is this name taken" still hold when the change is made. Names must
 * already be tidied (`tidyName`).
 */

const ok = (id?: string): Result => ({ ok: true, id })
const fail = (error: string): Result => ({ ok: false, error })
const GONE = "That no longer exists. Reload the page."

export const lockServices = (tx: Tx) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtext('serving.service'))`)

const created = (by: string) => ({ createdBy: by, updatedBy: by })

const personColumns = {
  personId: person.id,
  firstName: person.firstName,
  nickname: person.nickname,
  lastName: person.lastName,
  isActive: person.isActive,
  isChild: person.isChild,
}

// ---------------------------------------------------------------------------
// Reading.
// ---------------------------------------------------------------------------

/**
 * A service with its teams, roles and people, or null. Each role has its `pool`: the active people
 * of the template role it came from. `elsewhere` names, by person, the other services they serve
 * in that day.
 */
export async function serviceDetail<T extends Record<string, unknown>>(
  db: NodePgDatabase<T> | Tx,
  serviceId: string,
) {
  const [found] = await db
    .select({
      id: service.id,
      title: service.title,
      notes: service.notes,
      sermonTitle: service.sermonTitle,
      seriesId: service.sermonSeriesId,
      seriesTitle: sermonSeries.title,
      imageKey: sermonSeries.seriesImage,
      startsAt: calendarEvent.startsAt,
      endsAt: calendarEvent.endsAt,
    })
    .from(service)
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .leftJoin(sermonSeries, eq(sermonSeries.id, service.sermonSeriesId))
    .where(eq(service.id, serviceId))
  if (!found) return null

  const teams = await db
    .select({ id: serviceTeam.id, name: serviceTeam.name, description: serviceTeam.description })
    .from(serviceTeam)
    .where(eq(serviceTeam.serviceId, serviceId))
    .orderBy(asc(serviceTeam.position), asc(serviceTeam.id))
  const teamIds = teams.map((row) => row.id)
  const roles = await db
    .select({
      id: serviceTeamRole.id,
      teamId: serviceTeamRole.teamId,
      sourceRoleId: serviceTeamRole.sourceRoleId,
      name: serviceTeamRole.name,
      description: serviceTeamRole.description,
    })
    .from(serviceTeamRole)
    .where(inArray(serviceTeamRole.teamId, teamIds))
    .orderBy(asc(serviceTeamRole.id))
  const people = await db
    .select({ id: serviceTeamPerson.id, roleId: serviceTeamPerson.teamRoleId, ...personColumns })
    .from(serviceTeamPerson)
    .innerJoin(person, eq(person.id, serviceTeamPerson.personId))
    .where(inArray(serviceTeamPerson.teamId, teamIds))
    .orderBy(asc(person.firstName), asc(person.lastName))
  const sourceIds = roles.flatMap((role) => role.sourceRoleId ?? [])
  const pool = await db
    .select({ roleId: teamPerson.teamRoleId, ...personColumns })
    .from(teamPerson)
    .innerJoin(person, eq(person.id, teamPerson.personId))
    .where(and(inArray(teamPerson.teamRoleId, sourceIds), eq(person.isActive, true)))
    .orderBy(asc(person.firstName), asc(person.lastName))

  const { from, to } = sastDay(found.startsAt)
  const others = await db
    .select({ personId: serviceTeamPerson.personId, serviceId: service.id, title: service.title })
    .from(serviceTeamPerson)
    .innerJoin(serviceTeam, eq(serviceTeam.id, serviceTeamPerson.teamId))
    .innerJoin(service, eq(service.id, serviceTeam.serviceId))
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .where(
      and(
        ne(service.id, serviceId),
        gte(calendarEvent.startsAt, from),
        lt(calendarEvent.startsAt, to),
      ),
    )
    .orderBy(asc(calendarEvent.startsAt))
  // Each other service once for each person, however many roles they have in it.
  const elsewhere: Record<string, string[]> = {}
  const seen = new Set<string>()
  for (const row of others) {
    const key = `${row.personId} ${row.serviceId}`
    if (seen.has(key)) continue
    seen.add(key)
    ;(elsewhere[row.personId] ??= []).push(row.title)
  }

  const named = <P extends Parameters<typeof shortName>[0]>({
    firstName,
    nickname,
    lastName,
    ...rest
  }: P) => ({ ...rest, name: shortName({ firstName, nickname, lastName }) })

  const unavailable = await unavailableOn(
    db,
    [...people, ...pool].map((row) => row.personId),
    found.startsAt,
  )

  return {
    ...found,
    elsewhere,
    unavailable,
    teams: teams.map((team) => ({
      ...team,
      roles: roles
        .filter((role) => role.teamId === team.id)
        .map((role) => ({
          id: role.id,
          name: role.name,
          description: role.description,
          people: people
            .filter((p) => p.roleId === role.id)
            .map(({ roleId: _roleId, ...p }) => named(p)),
          pool: pool
            .filter((p) => p.roleId === role.sourceRoleId)
            .map(({ roleId: _roleId, ...p }) => named(p)),
        })),
    })),
  }
}

/** Who of these is blocked out on the date of a service. */
export async function unavailableForService<T extends Record<string, unknown>>(
  db: NodePgDatabase<T> | Tx,
  serviceId: string,
  personIds: string[],
) {
  const [found] = await db
    .select({ startsAt: calendarEvent.startsAt })
    .from(service)
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .where(eq(service.id, serviceId))
  return found ? unavailableOn(db, personIds, found.startsAt) : {}
}

// ---------------------------------------------------------------------------
// The service itself.
// ---------------------------------------------------------------------------

export type ServiceInput = {
  title: string
  date: string
  startTime: string
  endTime: string
  notes: string | null
  sermonTitle: string | null
  seriesId: string | null
}

/** Changes the service, and its calendar event with it. */
export async function updateService(
  tx: Tx,
  serviceId: string,
  input: ServiceInput,
  by: string,
): Promise<Result> {
  await lockServices(tx)
  const error = timesError(input.startTime, input.endTime)
  if (error) return fail(error)
  if (input.seriesId) {
    const [series] = await tx
      .select({ id: sermonSeries.id })
      .from(sermonSeries)
      .where(eq(sermonSeries.id, input.seriesId))
      .for("key share")
    if (!series) return fail("That series no longer exists. Reload the page.")
  }
  const { title, date, startTime, endTime, notes, sermonTitle, seriesId } = input
  const [before] = await tx
    .select({ startsAt: calendarEvent.startsAt })
    .from(service)
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .where(eq(service.id, serviceId))
  const [row] = await tx
    .update(service)
    .set({ title, notes, sermonTitle, sermonSeriesId: seriesId, updatedBy: by })
    .where(eq(service.id, serviceId))
    .returning({ eventId: service.eventId })
  if (!row) return fail(GONE)
  await tx
    .update(calendarEvent)
    .set({
      title,
      startsAt: sastInstant(date, startTime),
      endsAt: sastInstant(date, endTime),
      updatedBy: by,
    })
    .where(eq(calendarEvent.id, row.eventId))
  // A new time needs a fresh answer from everyone.
  if (before && before.startsAt.getTime() !== sastInstant(date, startTime).getTime()) {
    const teams = tx
      .select({ id: serviceTeam.id })
      .from(serviceTeam)
      .where(eq(serviceTeam.serviceId, serviceId))
    await tx
      .update(serviceTeamPerson)
      .set({ reply: null, repliedAt: null, repliedBy: null, declineReason: null })
      .where(inArray(serviceTeamPerson.teamId, teams))
  }
  return ok(serviceId)
}

/** Deletes a service, its roster and its calendar event. Past services are kept. */
export async function deleteService(tx: Tx, serviceId: string, now: Date): Promise<Result> {
  await lockServices(tx)
  const [row] = await tx
    .select({ eventId: service.eventId, startsAt: calendarEvent.startsAt })
    .from(service)
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .where(eq(service.id, serviceId))
  if (!row) return ok()
  if (isPastService(row.startsAt, now)) return fail("A past service cannot be deleted.")
  // The service first: its event cannot go while it is used.
  await tx.delete(service).where(eq(service.id, serviceId))
  await tx.delete(calendarEvent).where(eq(calendarEvent.id, row.eventId))
  return ok()
}

// ---------------------------------------------------------------------------
// Teams and roles of this service only.
// ---------------------------------------------------------------------------

type PartInput = { name: string; description: string | null }

async function teamNameTaken(tx: Tx, serviceId: string, name: string, except?: string) {
  const rows = await tx
    .select({ id: serviceTeam.id })
    .from(serviceTeam)
    .where(
      and(eq(serviceTeam.serviceId, serviceId), sql`lower(${serviceTeam.name}) = lower(${name})`),
    )
  return rows.some((row) => row.id !== except)
}

async function roleNameTaken(tx: Tx, teamId: string, name: string, except?: string) {
  const rows = await tx
    .select({ id: serviceTeamRole.id })
    .from(serviceTeamRole)
    .where(
      and(eq(serviceTeamRole.teamId, teamId), sql`lower(${serviceTeamRole.name}) = lower(${name})`),
    )
  return rows.some((row) => row.id !== except)
}

export async function addServiceTeam(
  tx: Tx,
  serviceId: string,
  input: PartInput,
  by: string,
): Promise<Result> {
  await lockServices(tx)
  const [parent] = await tx
    .select({ id: service.id })
    .from(service)
    .where(eq(service.id, serviceId))
  if (!parent) return fail(GONE)
  if (await teamNameTaken(tx, serviceId, input.name)) {
    return fail("This service already has a team with that name.")
  }
  const [{ position }] = await tx
    .select({ position: sql<number>`coalesce(max(${serviceTeam.position}), -1) + 1` })
    .from(serviceTeam)
    .where(eq(serviceTeam.serviceId, serviceId))
  const [row] = await tx
    .insert(serviceTeam)
    .values({ serviceId, ...input, position, ...created(by) })
    .returning({ id: serviceTeam.id })
  await tx
    .insert(serviceTeamRole)
    .values({ teamId: row.id, name: DEFAULT_ROLE_NAME, ...created(by) })
  return ok(row.id)
}

export async function updateServiceTeam(
  tx: Tx,
  teamId: string,
  input: PartInput,
  by: string,
): Promise<Result> {
  await lockServices(tx)
  const [row] = await tx
    .select({ serviceId: serviceTeam.serviceId })
    .from(serviceTeam)
    .where(eq(serviceTeam.id, teamId))
  if (!row) return fail(GONE)
  if (await teamNameTaken(tx, row.serviceId, input.name, teamId)) {
    return fail("This service already has a team with that name.")
  }
  await tx
    .update(serviceTeam)
    .set({ ...input, updatedBy: by })
    .where(eq(serviceTeam.id, teamId))
  return ok(teamId)
}

export async function deleteServiceTeam(tx: Tx, teamId: string): Promise<Result> {
  await lockServices(tx)
  await tx.delete(serviceTeam).where(eq(serviceTeam.id, teamId))
  return ok()
}

export async function addServiceRole(
  tx: Tx,
  teamId: string,
  input: PartInput,
  by: string,
): Promise<Result> {
  await lockServices(tx)
  const [parent] = await tx
    .select({ id: serviceTeam.id })
    .from(serviceTeam)
    .where(eq(serviceTeam.id, teamId))
  if (!parent) return fail(GONE)
  if (await roleNameTaken(tx, teamId, input.name)) {
    return fail("This team already has a role with that name.")
  }
  const [row] = await tx
    .insert(serviceTeamRole)
    .values({ teamId, ...input, ...created(by) })
    .returning({ id: serviceTeamRole.id })
  return ok(row.id)
}

export async function updateServiceRole(
  tx: Tx,
  roleId: string,
  input: PartInput,
  by: string,
): Promise<Result> {
  await lockServices(tx)
  const [row] = await tx
    .select({ teamId: serviceTeamRole.teamId })
    .from(serviceTeamRole)
    .where(eq(serviceTeamRole.id, roleId))
  if (!row) return fail(GONE)
  if (await roleNameTaken(tx, row.teamId, input.name, roleId)) {
    return fail("This team already has a role with that name.")
  }
  await tx
    .update(serviceTeamRole)
    .set({ ...input, updatedBy: by })
    .where(eq(serviceTeamRole.id, roleId))
  return ok(roleId)
}

export async function deleteServiceRole(tx: Tx, roleId: string): Promise<Result> {
  await lockServices(tx)
  await tx.delete(serviceTeamRole).where(eq(serviceTeamRole.id, roleId))
  return ok()
}

// ---------------------------------------------------------------------------
// People.
// ---------------------------------------------------------------------------

export async function addServicePerson(
  tx: Tx,
  roleId: string,
  personId: string,
  by: string,
): Promise<Result> {
  await lockServices(tx)
  const [role] = await tx
    .select({ teamId: serviceTeamRole.teamId, startsAt: calendarEvent.startsAt })
    .from(serviceTeamRole)
    .innerJoin(serviceTeam, eq(serviceTeam.id, serviceTeamRole.teamId))
    .innerJoin(service, eq(service.id, serviceTeam.serviceId))
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .where(eq(serviceTeamRole.id, roleId))
  const [found] = await tx
    .select({ isActive: person.isActive })
    .from(person)
    .where(eq(person.id, personId))
  if (!role || !found) return fail(GONE)
  if (!found.isActive) return fail("Inactive people cannot be added.")
  if (personId in (await unavailableOn(tx, [personId], role.startsAt))) {
    return fail("They are unavailable on that date.")
  }
  const [row] = await tx
    .insert(serviceTeamPerson)
    .values({ teamRoleId: roleId, teamId: role.teamId, personId, ...created(by) })
    .onConflictDoNothing()
    .returning({ id: serviceTeamPerson.id })
  return row ? ok(row.id) : fail("They already hold that role.")
}

export async function removeServicePerson(tx: Tx, assignmentId: string): Promise<Result> {
  await lockServices(tx)
  await tx.delete(serviceTeamPerson).where(eq(serviceTeamPerson.id, assignmentId))
  return ok()
}
