import { eq } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { calendarEvent } from "#/calendar"
import {
  behalfReply,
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
import type { Tx } from "./transaction"

/**
 * Adds the answer just saved on a roster row to the history, if `by` answered for someone else.
 * Call it in the same transaction as the save.
 */
export async function recordBehalfReply<T extends Record<string, unknown>>(
  db: NodePgDatabase<T> | Tx,
  assignmentId: string,
  by: string,
) {
  const [row] = await db
    .select({
      personId: person.id,
      firstName: person.firstName,
      nickname: person.nickname,
      lastName: person.lastName,
      accountName: user.name,
      serviceTitle: service.title,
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
    .leftJoin(userPerson, eq(userPerson.personId, person.id))
    .leftJoin(user, eq(user.id, userPerson.userId))
    .where(eq(serviceTeamPerson.id, assignmentId))
  if (!row?.reply || !answeredBy(row.reply, by, row.accountName)) return
  const { firstName, nickname, lastName, accountName: _, reply, ...kept } = row
  await db.insert(behalfReply).values({
    ...kept,
    assignmentId,
    personName: shortName({ firstName, nickname, lastName }),
    reply,
    createdBy: by,
    updatedBy: by,
  })
}
