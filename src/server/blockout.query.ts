import { and, asc, eq, gte, inArray, lt, lte } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { calendarEvent } from "#/calendar"
import { blockout, person, service, serviceTeam, serviceTeamPerson } from "#/db/schema"
import { blockoutError, unavailableFrom } from "#/lib/blockout-rules"
import { sastDate, sastInstant } from "#/lib/service-dates"
import { isPastService } from "#/lib/service-rules"
import { lockServices } from "./service-detail.query"
import type { Result } from "./templates.query"
import type { Tx } from "./transaction"

/*
 * Blockout dates. Callers check whose they may change. Whether someone is unavailable for a service
 * is always worked out from these and the service's date, never copied onto their assignment.
 */

type Db<T extends Record<string, unknown>> = NodePgDatabase<T> | Tx

const GONE = "That blockout no longer exists. Reload the page."

/** These people's blockouts that have not ended, soonest first. */
export const listBlockouts = <T extends Record<string, unknown>>(
  db: Db<T>,
  personIds: string[],
  now: Date,
) =>
  db
    .select({
      id: blockout.id,
      personId: blockout.personId,
      from: blockout.fromDate,
      to: blockout.toDate,
      reason: blockout.reason,
    })
    .from(blockout)
    .where(and(inArray(blockout.personId, personIds), gte(blockout.toDate, sastDate(now))))
    .orderBy(asc(blockout.fromDate), asc(blockout.id))

/**
 * Who of these is unavailable for a service starting then, with their reason. Nobody for a past
 * service: a blockout never changes what has happened.
 */
export async function unavailableOn<T extends Record<string, unknown>>(
  db: Db<T>,
  personIds: string[],
  startsAt: Date,
  now = new Date(),
) {
  if (personIds.length === 0 || isPastService(startsAt, now)) return {}
  const day = sastDate(startsAt)
  const rows = await db
    .select({ personId: blockout.personId, reason: blockout.reason })
    .from(blockout)
    .where(
      and(
        inArray(blockout.personId, personIds),
        lte(blockout.fromDate, day),
        gte(blockout.toDate, day),
      ),
    )
    .orderBy(asc(blockout.id))
  return unavailableFrom(rows)
}

/** Whether the person on this assignment is unavailable for its service. */
export async function assignmentUnavailable<T extends Record<string, unknown>>(
  db: Db<T>,
  assignmentId: string,
  now = new Date(),
) {
  const [found] = await db
    .select({ personId: serviceTeamPerson.personId, startsAt: calendarEvent.startsAt })
    .from(serviceTeamPerson)
    .innerJoin(serviceTeam, eq(serviceTeam.id, serviceTeamPerson.teamId))
    .innerJoin(service, eq(service.id, serviceTeam.serviceId))
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .where(eq(serviceTeamPerson.id, assignmentId))
  if (!found) return false
  return found.personId in (await unavailableOn(db, [found.personId], found.startsAt, now))
}

export type BlockoutInput = {
  /** Given to change that one. */
  id?: string
  personId: string
  from: string
  to: string
  reason: string | null
}

/**
 * Adds or changes a blockout. Any "accepted" it covers is cleared, so that removing the blockout
 * later leaves them to be asked again.
 */
export async function saveBlockout(
  tx: Tx,
  { id, personId, from, to, reason }: BlockoutInput,
  by: string,
  now = new Date(),
): Promise<Result> {
  await lockServices(tx)
  const today = sastDate(now)
  const error = blockoutError(from, to, today)
  if (error) return { ok: false, error }
  const values = { fromDate: from, toDate: to, reason, updatedBy: by }
  if (id) {
    const changed = await tx
      .update(blockout)
      .set(values)
      .where(and(eq(blockout.id, id), eq(blockout.personId, personId)))
      .returning({ id: blockout.id })
    if (changed.length === 0) return { ok: false, error: GONE }
  } else {
    const [found] = await tx.select({ id: person.id }).from(person).where(eq(person.id, personId))
    if (!found) return { ok: false, error: "That person no longer exists. Reload the page." }
    await tx.insert(blockout).values({ personId, ...values, createdBy: by })
  }

  const covered = tx
    .select({ id: serviceTeam.id })
    .from(serviceTeam)
    .innerJoin(service, eq(service.id, serviceTeam.serviceId))
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .where(
      and(
        // Not before today: past services stay as they were.
        gte(calendarEvent.startsAt, sastInstant(from > today ? from : today, "00:00")),
        lt(
          calendarEvent.startsAt,
          new Date(sastInstant(to, "00:00").getTime() + 24 * 60 * 60 * 1000),
        ),
      ),
    )
  await tx
    .update(serviceTeamPerson)
    .set({ reply: null, repliedAt: null, repliedBy: null, declineReason: null, updatedBy: by })
    .where(
      and(
        eq(serviceTeamPerson.personId, personId),
        eq(serviceTeamPerson.reply, "accepted"),
        inArray(serviceTeamPerson.teamId, covered),
      ),
    )
  return { ok: true }
}

/** Removes one of this person's blockouts. */
export async function deleteBlockout(tx: Tx, id: string, personId: string): Promise<Result> {
  await lockServices(tx)
  await tx.delete(blockout).where(and(eq(blockout.id, id), eq(blockout.personId, personId)))
  return { ok: true }
}
