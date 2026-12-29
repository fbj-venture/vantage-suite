import { and, asc, eq, gte, inArray, ne } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { calendarEvent } from "#/calendar"
import {
  householdAnswers,
  householdMember,
  person,
  service,
  serviceTeam,
  serviceTeamPerson,
  serviceTeamRole,
  user,
  userPerson,
} from "#/db/schema"
import { answeredBy } from "#/lib/answered-by"
import { shortName } from "#/lib/person-format"
import { replyChange, type Reply } from "#/lib/reply-rules"
import { recordBehalfReply } from "./behalf-reply"
import { unavailableOn } from "./blockout.query"
import type { Tx } from "./transaction"

/*
 * A signed-in user's own serving, and their children's: the children of any household they are an
 * adult in. Roles also include the other adults of those households who have opted in. Nobody can
 * read or answer for anyone else.
 */

type Db<T extends Record<string, unknown>> = NodePgDatabase<T> | Tx

export async function answersFor<T extends Record<string, unknown>>(db: Db<T>, userId: string) {
  const [me] = await db
    .select({ id: person.id, isChild: person.isChild })
    .from(userPerson)
    .innerJoin(person, eq(person.id, userPerson.personId))
    .where(eq(userPerson.userId, userId))
  if (!me) return null
  if (me.isChild) return { myId: me.id, isChild: true, ids: [me.id] }
  const homes = db
    .select({ id: householdMember.householdId })
    .from(householdMember)
    .where(eq(householdMember.personId, me.id))
  const children = await db
    .select({ id: person.id })
    .from(householdMember)
    .innerJoin(person, eq(person.id, householdMember.personId))
    .where(and(inArray(householdMember.householdId, homes), eq(person.isChild, true)))
  return { myId: me.id, isChild: false, ids: [me.id, ...children.map((child) => child.id)] }
}

/** The other adults in this person's households who let the household answer for them. */
async function optedInAdults<T extends Record<string, unknown>>(db: Db<T>, personId: string) {
  const homes = db
    .select({ id: householdMember.householdId })
    .from(householdMember)
    .where(eq(householdMember.personId, personId))
  const rows = await db
    .selectDistinct({ id: person.id })
    .from(householdMember)
    .innerJoin(person, eq(person.id, householdMember.personId))
    .innerJoin(householdAnswers, eq(householdAnswers.personId, person.id))
    .where(
      and(
        inArray(householdMember.householdId, homes),
        eq(person.isChild, false),
        ne(person.id, personId),
      ),
    )
  return rows.map((row) => row.id)
}

/** Turns letting the household answer on or off, for the user's own person only. */
export async function setHouseholdAnswers<T extends Record<string, unknown>>(
  db: Db<T>,
  userId: string,
  on: boolean,
  by: string,
) {
  const who = await answersFor(db, userId)
  if (!who || who.isChild) return { ok: false as const, error: "That is not yours to change." }
  if (on) {
    await db
      .insert(householdAnswers)
      .values({ personId: who.myId, createdBy: by, updatedBy: by })
      .onConflictDoNothing()
  } else {
    await db.delete(householdAnswers).where(eq(householdAnswers.personId, who.myId))
  }
  return { ok: true as const }
}

/** Roles from `from` onwards, earliest first. `linked` is false for an account with no person. */
export async function myServing<T extends Record<string, unknown>>(
  db: Db<T>,
  userId: string,
  from: Date,
) {
  const who = await answersFor(db, userId)
  if (!who) return { linked: false, householdMayAnswer: null, roles: [] }
  // Null for a child, who has no say in it.
  let householdMayAnswer: boolean | null = null
  let ids = who.ids
  if (!who.isChild) {
    const [own] = await db
      .select({ personId: householdAnswers.personId })
      .from(householdAnswers)
      .where(eq(householdAnswers.personId, who.myId))
    householdMayAnswer = own !== undefined
    ids = [...ids, ...(await optedInAdults(db, who.myId))]
  }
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
      updatedBy: serviceTeamPerson.updatedBy,
      accountName: user.name,
    })
    .from(serviceTeamPerson)
    .innerJoin(person, eq(person.id, serviceTeamPerson.personId))
    .innerJoin(serviceTeamRole, eq(serviceTeamRole.id, serviceTeamPerson.teamRoleId))
    .innerJoin(serviceTeam, eq(serviceTeam.id, serviceTeamPerson.teamId))
    .innerJoin(service, eq(service.id, serviceTeam.serviceId))
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .leftJoin(userPerson, eq(userPerson.personId, person.id))
    .leftJoin(user, eq(user.id, userPerson.userId))
    .where(and(inArray(serviceTeamPerson.personId, ids), gte(calendarEvent.startsAt, from)))
    .orderBy(asc(calendarEvent.startsAt), asc(serviceTeamPerson.id))
  // By service and person: blocked out on its date, so shown as declined.
  const away = new Set<string>()
  for (const row of rows) {
    const found = await unavailableOn(db, [row.personId], row.startsAt)
    if (row.personId in found) away.add(row.assignmentId)
  }
  return {
    linked: true,
    householdMayAnswer,
    roles: rows.map(
      ({ firstName, nickname, lastName, personId, updatedBy, accountName, ...row }) => ({
        ...row,
        // A blockout declines without anyone answering.
        answeredBy: away.has(row.assignmentId)
          ? null
          : answeredBy(row.reply, updatedBy, accountName),
        unavailable: away.has(row.assignmentId),
        reply: away.has(row.assignmentId) ? ("declined" as const) : row.reply,
        name: shortName({ firstName, nickname, lastName }),
        mine: personId === who.myId,
      }),
    ),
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
  await db.transaction(async (tx) => {
    await tx
      .update(serviceTeamPerson)
      .set({
        reply,
        declineReason: change.declineReason,
        repliedAt: new Date(),
        repliedBy: by,
        updatedBy: by,
      })
      .where(eq(serviceTeamPerson.id, assignmentId))
    await recordBehalfReply(tx, assignmentId, by)
  })
  return { ok: true as const }
}
