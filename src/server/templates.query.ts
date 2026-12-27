import { and, asc, eq, gte, inArray, or, sql } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { calendarEvent } from "#/calendar"
import {
  person,
  service,
  serviceTeam,
  serviceTeamRole,
  team,
  teamPerson,
  teamRole,
  template,
} from "#/db/schema"
import { shortName } from "#/lib/person-format"
import { timesError, type Frequency, type IntervalUnit } from "#/lib/service-dates"
import { copyTitle, DEFAULT_ROLE_NAME, leaderAfterRemoval } from "#/lib/template-rules"
import { matchesEveryName } from "./person-name-match"
import type { Tx } from "./transaction"

/*
 * Reading and changing service templates. Callers check permissions. Every change takes `lock`, so
 * checks such as "is this name taken" still hold when the change is made. Names must already be
 * tidied (`tidyName`).
 */

/** `ok: false` carries a message for the user. */
export type Result = { ok: true; id?: string } | { ok: false; error: string }

const ok = (id?: string): Result => ({ ok: true, id })
const fail = (error: string): Result => ({ ok: false, error })
const GONE = "That no longer exists. Reload the page."

/** One change to templates at a time, until the transaction ends. There are few of them. */
export const lockTemplates = (tx: Tx) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtext('serving.template'))`)

const created = (by: string) => ({ createdBy: by, updatedBy: by })

// ---------------------------------------------------------------------------
// Reading.
// ---------------------------------------------------------------------------

const scheduleColumns = {
  frequency: template.frequency,
  repeatEvery: template.repeatEvery,
  repeatUnit: template.repeatUnit,
  occurrences: template.occurrences,
  startTime: template.startTime,
  endTime: template.endTime,
}

export const listTemplatesQuery = <T extends Record<string, unknown>>(db: NodePgDatabase<T> | Tx) =>
  db
    .select({ id: template.id, title: template.title, notes: template.notes })
    .from(template)
    .orderBy(asc(template.position), asc(sql`lower(${template.title})`))

/** A template with its teams, roles and people, or null. Roles are in the order added. */
export async function templateDetail<T extends Record<string, unknown>>(
  db: NodePgDatabase<T> | Tx,
  templateId: string,
) {
  const [row] = await db
    .select({
      id: template.id,
      title: template.title,
      notes: template.notes,
      ...scheduleColumns,
    })
    .from(template)
    .where(eq(template.id, templateId))
  if (!row) return null
  // Postgres gives times with seconds.
  const found = {
    ...row,
    startTime: row.startTime?.slice(0, 5) ?? null,
    endTime: row.endTime?.slice(0, 5) ?? null,
  }

  const teams = await db
    .select({
      id: team.id,
      name: team.name,
      description: team.description,
      leaderId: team.leaderId,
    })
    .from(team)
    .where(eq(team.templateId, templateId))
    .orderBy(asc(team.position), asc(team.id))
  const teamIds = teams.map((row) => row.id)
  const roles = await db
    .select({
      id: teamRole.id,
      teamId: teamRole.teamId,
      name: teamRole.name,
      description: teamRole.description,
    })
    .from(teamRole)
    .where(inArray(teamRole.teamId, teamIds))
    .orderBy(asc(teamRole.id))
  const people = await db
    .select({
      id: teamPerson.id,
      roleId: teamPerson.teamRoleId,
      personId: person.id,
      firstName: person.firstName,
      nickname: person.nickname,
      lastName: person.lastName,
      isActive: person.isActive,
      isChild: person.isChild,
    })
    .from(teamPerson)
    .innerJoin(person, eq(person.id, teamPerson.personId))
    .where(inArray(teamPerson.teamId, teamIds))
    .orderBy(asc(person.firstName), asc(person.lastName))

  return {
    ...found,
    teams: teams.map(({ leaderId, ...row }) => ({
      ...row,
      leaderPersonId: people.find((p) => p.id === leaderId)?.personId ?? null,
      roles: roles
        .filter((role) => role.teamId === row.id)
        .map((role) => ({
          id: role.id,
          name: role.name,
          description: role.description,
          people: people
            .filter((p) => p.roleId === role.id)
            .map(({ roleId: _roleId, firstName, nickname, lastName, ...p }) => ({
              ...p,
              name: shortName({ firstName, nickname, lastName }),
            })),
        })),
    })),
  }
}

/** Active people, adults and children, whose names match. Give at least one term. */
export const searchPeopleQuery = <T extends Record<string, unknown>>(
  db: NodePgDatabase<T>,
  terms: string[],
) =>
  db
    .select({
      id: person.id,
      firstName: person.firstName,
      nickname: person.nickname,
      lastName: person.lastName,
      isChild: person.isChild,
    })
    .from(person)
    .where(and(eq(person.isActive, true), matchesEveryName(terms)))
    .orderBy(asc(person.firstName), asc(person.lastName))
    .limit(8)

/**
 * Services from `from` onwards that were made from a template, or use any of some template roles.
 * Deleting those would leave the services without people to pick from.
 */
export const upcomingUsesQuery = <T extends Record<string, unknown>>(
  db: NodePgDatabase<T> | Tx,
  { templateId, roleIds }: { templateId?: string; roleIds: string[] },
  from: Date,
) =>
  db
    .selectDistinct({ title: service.title, startsAt: calendarEvent.startsAt })
    .from(service)
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .leftJoin(serviceTeam, eq(serviceTeam.serviceId, service.id))
    .leftJoin(serviceTeamRole, eq(serviceTeamRole.teamId, serviceTeam.id))
    .where(
      and(
        gte(calendarEvent.startsAt, from),
        or(
          templateId ? eq(service.templateId, templateId) : undefined,
          inArray(serviceTeamRole.sourceRoleId, roleIds),
        ),
      ),
    )
    .orderBy(asc(calendarEvent.startsAt))

// ---------------------------------------------------------------------------
// Templates.
// ---------------------------------------------------------------------------

type TemplateInput = { title: string; notes: string | null }
type PartInput = { name: string; description: string | null }

async function titleTaken(tx: Tx, title: string, except?: string) {
  const rows = await tx
    .select({ id: template.id })
    .from(template)
    .where(sql`lower(${template.title}) = lower(${title})`)
  return rows.some((row) => row.id !== except)
}

const nextTemplatePosition = async (tx: Tx) => {
  const [{ position }] = await tx
    .select({ position: sql<number>`coalesce(max(${template.position}), -1) + 1` })
    .from(template)
  return position
}

export async function createTemplate(tx: Tx, input: TemplateInput, by: string): Promise<Result> {
  await lockTemplates(tx)
  if (await titleTaken(tx, input.title)) return fail("A template already has that name.")
  const [row] = await tx
    .insert(template)
    .values({ ...input, position: await nextTemplatePosition(tx), ...created(by) })
    .returning({ id: template.id })
  return ok(row.id)
}

export async function updateTemplate(
  tx: Tx,
  id: string,
  input: TemplateInput,
  by: string,
): Promise<Result> {
  await lockTemplates(tx)
  if (await titleTaken(tx, input.title, id)) return fail("A template already has that name.")
  const rows = await tx
    .update(template)
    .set({ ...input, updatedBy: by })
    .where(eq(template.id, id))
    .returning({ id: template.id })
  return rows.length ? ok(id) : fail(GONE)
}

export type Schedule = {
  frequency: Frequency
  repeatEvery: number
  repeatUnit: IntervalUnit
  occurrences: number | null
  startTime: string
  endTime: string
}

/** How often the template's services happen, and when in the day. */
export async function updateSchedule(
  tx: Tx,
  id: string,
  schedule: Schedule,
  by: string,
): Promise<Result> {
  await lockTemplates(tx)
  const error = timesError(schedule.startTime, schedule.endTime)
  if (error) return fail(error)
  if (schedule.frequency === "fixed" && !schedule.occurrences) {
    return fail("Say how many services there are.")
  }
  const occurrences = schedule.frequency === "fixed" ? schedule.occurrences : null
  const rows = await tx
    .update(template)
    .set({ ...schedule, occurrences, updatedBy: by })
    .where(eq(template.id, id))
    .returning({ id: template.id })
  return rows.length ? ok(id) : fail(GONE)
}

/** Whether `ids` lists each of the `rows` exactly once. */
const listsAll = (ids: string[], rows: { id: string }[]) => {
  const listed = new Set(ids)
  return rows.length === ids.length && rows.every((row) => listed.has(row.id))
}

/** Puts the templates in this order. It must list each of them once. */
export async function reorderTemplates(tx: Tx, ids: string[], by: string): Promise<Result> {
  await lockTemplates(tx)
  const rows = await tx.select({ id: template.id }).from(template)
  if (!listsAll(ids, rows)) return fail("The templates have changed. Reload the page.")
  for (const [position, id] of ids.entries()) {
    await tx.update(template).set({ position, updatedBy: by }).where(eq(template.id, id))
  }
  return ok()
}

/** Why something cannot be deleted, or null when no upcoming service uses it. */
async function inUse(tx: Tx, uses: { templateId?: string; roleIds: string[] }, from: Date) {
  const services = await upcomingUsesQuery(tx, uses, from)
  if (services.length === 0) return null
  const named = services
    .slice(0, 3)
    .map((s) => `${s.title} (${s.startsAt.toLocaleDateString("en-ZA")})`)
  const more = services.length - named.length
  return fail(
    `Upcoming services use this: ${named.join(", ")}${more > 0 ? ` and ${more} more` : ""}.`,
  )
}

const roleIdsOfTemplate = async (tx: Tx, templateId: string) =>
  (
    await tx
      .select({ id: teamRole.id })
      .from(teamRole)
      .innerJoin(team, eq(team.id, teamRole.teamId))
      .where(eq(team.templateId, templateId))
  ).map((row) => row.id)

export async function deleteTemplate(tx: Tx, id: string, from: Date): Promise<Result> {
  await lockTemplates(tx)
  const roleIds = await roleIdsOfTemplate(tx, id)
  const refused = await inUse(tx, { templateId: id, roleIds }, from)
  if (refused) return refused
  await tx.delete(template).where(eq(template.id, id))
  return ok()
}

/** A new template with the same teams, roles, people and leaders. Inactive people are left out. */
export async function duplicateTemplate(tx: Tx, id: string, by: string): Promise<Result> {
  await lockTemplates(tx)
  const source = await templateDetail(tx, id)
  if (!source) return fail(GONE)
  const titles = await tx.select({ title: template.title }).from(template)
  const title = copyTitle(
    source.title,
    titles.map((row) => row.title),
  )
  const [copy] = await tx
    .insert(template)
    .values({
      title,
      notes: source.notes,
      position: await nextTemplatePosition(tx),
      frequency: source.frequency,
      repeatEvery: source.repeatEvery,
      repeatUnit: source.repeatUnit,
      occurrences: source.occurrences,
      startTime: source.startTime,
      endTime: source.endTime,
      ...created(by),
    })
    .returning({ id: template.id })

  // One row at a time, so the copy keeps the order.
  for (const [position, from] of source.teams.entries()) {
    const [newTeam] = await tx
      .insert(team)
      .values({
        templateId: copy.id,
        name: from.name,
        description: from.description,
        position,
        ...created(by),
      })
      .returning({ id: team.id })
    for (const role of from.roles) {
      const [newRole] = await tx
        .insert(teamRole)
        .values({
          teamId: newTeam.id,
          name: role.name,
          description: role.description,
          ...created(by),
        })
        .returning({ id: teamRole.id })
      for (const member of role.people.filter((p) => p.isActive)) {
        const [assignment] = await tx
          .insert(teamPerson)
          .values({
            teamRoleId: newRole.id,
            teamId: newTeam.id,
            personId: member.personId,
            ...created(by),
          })
          .returning({ id: teamPerson.id })
        if (member.personId === from.leaderPersonId) {
          await tx.update(team).set({ leaderId: assignment.id }).where(eq(team.id, newTeam.id))
        }
      }
    }
  }
  return ok(copy.id)
}

// ---------------------------------------------------------------------------
// Teams and roles.
// ---------------------------------------------------------------------------

async function teamNameTaken(tx: Tx, templateId: string, name: string, except?: string) {
  const rows = await tx
    .select({ id: team.id })
    .from(team)
    .where(and(eq(team.templateId, templateId), sql`lower(${team.name}) = lower(${name})`))
  return rows.some((row) => row.id !== except)
}

async function roleNameTaken(tx: Tx, teamId: string, name: string, except?: string) {
  const rows = await tx
    .select({ id: teamRole.id })
    .from(teamRole)
    .where(and(eq(teamRole.teamId, teamId), sql`lower(${teamRole.name}) = lower(${name})`))
  return rows.some((row) => row.id !== except)
}

export async function addTeam(
  tx: Tx,
  templateId: string,
  input: PartInput,
  by: string,
): Promise<Result> {
  await lockTemplates(tx)
  const [parent] = await tx
    .select({ id: template.id })
    .from(template)
    .where(eq(template.id, templateId))
  if (!parent) return fail(GONE)
  if (await teamNameTaken(tx, templateId, input.name)) {
    return fail("This template already has a team with that name.")
  }
  const [{ position }] = await tx
    .select({ position: sql<number>`coalesce(max(${team.position}), -1) + 1` })
    .from(team)
    .where(eq(team.templateId, templateId))
  const [row] = await tx
    .insert(team)
    .values({ templateId, ...input, position, ...created(by) })
    .returning({ id: team.id })
  await tx.insert(teamRole).values({ teamId: row.id, name: DEFAULT_ROLE_NAME, ...created(by) })
  return ok(row.id)
}

export async function updateTeam(
  tx: Tx,
  teamId: string,
  input: PartInput,
  by: string,
): Promise<Result> {
  await lockTemplates(tx)
  const [row] = await tx
    .select({ templateId: team.templateId })
    .from(team)
    .where(eq(team.id, teamId))
  if (!row) return fail(GONE)
  if (await teamNameTaken(tx, row.templateId, input.name, teamId)) {
    return fail("This template already has a team with that name.")
  }
  await tx
    .update(team)
    .set({ ...input, updatedBy: by })
    .where(eq(team.id, teamId))
  return ok(teamId)
}

/** Puts the template's teams in this order. It must list each of them once. */
export async function reorderTeams(
  tx: Tx,
  templateId: string,
  teamIds: string[],
  by: string,
): Promise<Result> {
  await lockTemplates(tx)
  const rows = await tx.select({ id: team.id }).from(team).where(eq(team.templateId, templateId))
  if (!listsAll(teamIds, rows)) return fail("The teams have changed. Reload the page.")
  for (const [position, id] of teamIds.entries()) {
    await tx.update(team).set({ position, updatedBy: by }).where(eq(team.id, id))
  }
  return ok()
}

export async function deleteTeam(tx: Tx, teamId: string, from: Date): Promise<Result> {
  await lockTemplates(tx)
  const roles = await tx
    .select({ id: teamRole.id })
    .from(teamRole)
    .where(eq(teamRole.teamId, teamId))
  const refused = await inUse(tx, { roleIds: roles.map((role) => role.id) }, from)
  if (refused) return refused
  await tx.delete(team).where(eq(team.id, teamId))
  return ok()
}

export async function addRole(
  tx: Tx,
  teamId: string,
  input: PartInput,
  by: string,
): Promise<Result> {
  await lockTemplates(tx)
  const [parent] = await tx.select({ id: team.id }).from(team).where(eq(team.id, teamId))
  if (!parent) return fail(GONE)
  if (await roleNameTaken(tx, teamId, input.name)) {
    return fail("This team already has a role with that name.")
  }
  const [row] = await tx
    .insert(teamRole)
    .values({ teamId, ...input, ...created(by) })
    .returning({ id: teamRole.id })
  return ok(row.id)
}

export async function updateRole(
  tx: Tx,
  roleId: string,
  input: PartInput,
  by: string,
): Promise<Result> {
  await lockTemplates(tx)
  const [row] = await tx
    .select({ teamId: teamRole.teamId })
    .from(teamRole)
    .where(eq(teamRole.id, roleId))
  if (!row) return fail(GONE)
  if (await roleNameTaken(tx, row.teamId, input.name, roleId)) {
    return fail("This team already has a role with that name.")
  }
  await tx
    .update(teamRole)
    .set({ ...input, updatedBy: by })
    .where(eq(teamRole.id, roleId))
  return ok(roleId)
}

/** Before assignments are removed: keeps the team's leader if they still hold another role. */
async function moveLeader(tx: Tx, teamId: string, removed: string[], by: string) {
  const [row] = await tx.select({ leaderId: team.leaderId }).from(team).where(eq(team.id, teamId))
  const assignments = await tx
    .select({ id: teamPerson.id, personId: teamPerson.personId })
    .from(teamPerson)
    .where(eq(teamPerson.teamId, teamId))
  const leaderId = leaderAfterRemoval(row.leaderId, assignments, removed)
  if (leaderId !== row.leaderId) {
    await tx.update(team).set({ leaderId, updatedBy: by }).where(eq(team.id, teamId))
  }
}

export async function deleteRole(tx: Tx, roleId: string, from: Date, by: string): Promise<Result> {
  await lockTemplates(tx)
  const [role] = await tx
    .select({ teamId: teamRole.teamId })
    .from(teamRole)
    .where(eq(teamRole.id, roleId))
  if (!role) return ok()
  const refused = await inUse(tx, { roleIds: [roleId] }, from)
  if (refused) return refused
  const held = await tx
    .select({ id: teamPerson.id })
    .from(teamPerson)
    .where(eq(teamPerson.teamRoleId, roleId))
  await moveLeader(
    tx,
    role.teamId,
    held.map((row) => row.id),
    by,
  )
  await tx.delete(teamRole).where(eq(teamRole.id, roleId))
  return ok()
}

// ---------------------------------------------------------------------------
// People and leaders.
// ---------------------------------------------------------------------------

export async function addPerson(
  tx: Tx,
  roleId: string,
  personId: string,
  by: string,
): Promise<Result> {
  await lockTemplates(tx)
  const [role] = await tx
    .select({ teamId: teamRole.teamId })
    .from(teamRole)
    .where(eq(teamRole.id, roleId))
  const [found] = await tx
    .select({ isActive: person.isActive })
    .from(person)
    .where(eq(person.id, personId))
  if (!role || !found) return fail(GONE)
  if (!found.isActive) return fail("Inactive people cannot be added.")
  const [row] = await tx
    .insert(teamPerson)
    .values({ teamRoleId: roleId, teamId: role.teamId, personId, ...created(by) })
    .onConflictDoNothing()
    .returning({ id: teamPerson.id })
  return row ? ok(row.id) : fail("They already hold that role.")
}

export async function removePerson(tx: Tx, assignmentId: string, by: string): Promise<Result> {
  await lockTemplates(tx)
  const [row] = await tx
    .select({ teamId: teamPerson.teamId })
    .from(teamPerson)
    .where(eq(teamPerson.id, assignmentId))
  if (!row) return ok()
  await moveLeader(tx, row.teamId, [assignmentId], by)
  await tx.delete(teamPerson).where(eq(teamPerson.id, assignmentId))
  return ok()
}

/** Makes the person the team's leader, or with null leaves it without one. */
export async function setLeader(
  tx: Tx,
  teamId: string,
  personId: string | null,
  by: string,
): Promise<Result> {
  await lockTemplates(tx)
  let leaderId: string | null = null
  if (personId !== null) {
    const [assignment] = await tx
      .select({ id: teamPerson.id, isActive: person.isActive, isChild: person.isChild })
      .from(teamPerson)
      .innerJoin(person, eq(person.id, teamPerson.personId))
      .where(and(eq(teamPerson.teamId, teamId), eq(teamPerson.personId, personId)))
      .limit(1)
    if (!assignment || !assignment.isActive || assignment.isChild) {
      return fail("A leader must be an active adult with a role in the team.")
    }
    leaderId = assignment.id
  }
  await tx.update(team).set({ leaderId, updatedBy: by }).where(eq(team.id, teamId))
  return ok()
}
