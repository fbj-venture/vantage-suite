import { and, asc, eq, gte, inArray } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { calendarEvent } from "#/calendar"
import {
  householdMember,
  person,
  service,
  serviceTeam,
  serviceTeamPerson,
  serviceTeamRole,
  userPerson,
} from "#/db/schema"
import { shortName } from "#/lib/person-format"
import { replyChange, type Reply } from "#/lib/reply-rules"
import { unavailableOn } from "./blockout.query"
import type { Tx } from "./transaction"

/*
 * A signed-in user's own serving, and their children's: the children of any household they are an
 * adult in. Nobody can read or answer for anyone else.
 */

type Db<T extends Record<string, unknown>> = NodePgDatabase<T> | Tx

export async function answersFor<T extends Record<string, unknown>>(db: Db<T>, userId: string) {
  const [me] = await db
    .select({ id: person.id, isChild: person.isChild })
    .from(userPerson)
    .innerJoin(person, eq(person.id, userPerson.personId))
    .where(eq(userPerson.userId, userId))
  if (!me) return null
  if (me.isChild) return { myId: me.id, ids: [me.id] }
  const homes = db
    .select({ id: householdMember.householdId })
    .from(householdMember)
    .where(eq(householdMember.personId, me.id))
  const children = await db
    .select({ id: person.id })
    .from(householdMember)
    .innerJoin(person, eq(person.id, householdMember.personId))
    .where(and(inArray(householdMember.householdId, homes), eq(person.isChild, true)))
  return { myId: me.id, ids: [me.id, ...children.map((child) => child.id)] }
}

/** Roles from `from` onwards, earliest first. `linked` is false for an account with no person. */
export async function myServing<T extends Record<string, unknown>>(
  db: Db<T>,
  userId: string,
  from: Date,
) {
  const who = await answersFor(db, userId)
  if (!who) return { linked: false, roles: [] }
  const rows = await db
    .selectDistinct({
      assignmentId: serviceTeamPerson.id,
      personId: person.id,
      firstName: person.firstName,
      nickname: person.nickname,
      lastName: person.lastName,
      serviceId: service.id,
      title: service.title,
      startsAt: calendarEvent.startsAt,
      team: serviceTeam.name,
      role: serviceTeamRole.name,
      reply: serviceTeamPerson.reply,
      declineReason: serviceTeamPerson.declineReason,
    })
    .from(serviceTeamPerson)
    .innerJoin(person, eq(person.id, serviceTeamPerson.personId))
    .innerJoin(serviceTeamRole, eq(serviceTeamRole.id, serviceTeamPerson.teamRoleId))
    .innerJoin(serviceTeam, eq(serviceTeam.id, serviceTeamPerson.teamId))
    .innerJoin(service, eq(service.id, serviceTeam.serviceId))
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .where(and(inArray(serviceTeamPerson.personId, who.ids), gte(calendarEvent.startsAt, from)))
    .orderBy(asc(calendarEvent.startsAt), asc(serviceTeamPerson.id))
  // By service and person: blocked out on its date, so shown as declined.
  const away = new Set<string>()
  for (const row of rows) {
    const found = await unavailableOn(db, [row.personId], row.startsAt)
    if (row.personId in found) away.add(row.assignmentId)
  }
  return {
    linked: true,
    roles: rows.map(({ firstName, nickname, lastName, personId, ...row }) => ({
      ...row,
      unavailable: away.has(row.assignmentId),
      reply: away.has(row.assignmentId) ? ("declined" as const) : row.reply,
      name: shortName({ firstName, nickname, lastName }),
      mine: personId === who.myId,
    })),
  }
}

export async function answerRole<T extends Record<string, unknown>>(
  db: Db<T>,
  userId: string,
  assignmentId: string,
  reply: Reply,
  by: string,
  from: Date,
  reason?: string,
) {
  const { roles } = await myServing(db, userId, from)
  const mine = roles.find((role) => role.assignmentId === assignmentId)
  if (!mine) {
    return { ok: false as const, error: "That is no longer yours to answer. Reload the page." }
  }
  if (mine.unavailable && reply === "accepted") {
    return { ok: false as const, error: "Remove the blockout for that date first." }
  }
  const change = replyChange(mine.reply, reply, reason, mine.declineReason)
  if (!change.ok) return change
  await db
    .update(serviceTeamPerson)
    .set({
      reply,
      declineReason: change.declineReason,
      repliedAt: new Date(),
      repliedBy: by,
      updatedBy: by,
    })
    .where(eq(serviceTeamPerson.id, assignmentId))
  return { ok: true as const }
}
