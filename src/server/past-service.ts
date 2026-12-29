import { eq } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { calendarEvent } from "#/calendar"
import {
  orderItem,
  orderItemSong,
  service,
  serviceTeam,
  serviceTeamPerson,
  serviceTeamRole,
} from "#/db/schema"
import { mayChangeService } from "#/lib/service-rules"
import type { Result } from "./templates.query"
import type { Tx } from "./transaction"

/*
 * Only a scheduler changes what is in a past service. Each such change is made through `unlessPast`,
 * which names the thing being changed.
 */

/** The thing being changed, by its id. */
export type ChangeTarget =
  | { service: string }
  | { team: string }
  | { role: string }
  | { assignment: string }
  | { item: string }
  | { itemSong: string }

/** When the service holding the target starts. */
export function serviceStartQuery<T extends Record<string, unknown>>(
  db: NodePgDatabase<T> | Tx,
  target: ChangeTarget,
) {
  const query = db
    .select({ startsAt: calendarEvent.startsAt })
    .from(service)
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .$dynamic()
  if ("service" in target) return query.where(eq(service.id, target.service))
  if ("item" in target || "itemSong" in target) {
    const items = query.innerJoin(orderItem, eq(orderItem.serviceId, service.id))
    if ("item" in target) return items.where(eq(orderItem.id, target.item))
    return items
      .innerJoin(orderItemSong, eq(orderItemSong.itemId, orderItem.id))
      .where(eq(orderItemSong.id, target.itemSong))
  }
  const teams = query.innerJoin(serviceTeam, eq(serviceTeam.serviceId, service.id))
  if ("team" in target) return teams.where(eq(serviceTeam.id, target.team))
  if ("role" in target) {
    return teams
      .innerJoin(serviceTeamRole, eq(serviceTeamRole.teamId, serviceTeam.id))
      .where(eq(serviceTeamRole.id, target.role))
  }
  return teams
    .innerJoin(serviceTeamPerson, eq(serviceTeamPerson.teamId, serviceTeam.id))
    .where(eq(serviceTeamPerson.id, target.assignment))
}

/**
 * Makes the change, or refuses it: the target is in a past service and they may not schedule. A
 * target that has gone is left for the change to report.
 */
export async function unlessPast<R extends Result>(
  tx: Tx,
  target: ChangeTarget,
  maySchedule: boolean,
  change: () => Promise<R>,
  now = new Date(),
): Promise<R | Result> {
  const [found] = await serviceStartQuery(tx, target)
  if (found && !mayChangeService(found.startsAt, now, { edit: true, schedule: maySchedule })) {
    return { ok: false, error: "Only a scheduler can change a past service." }
  }
  return change()
}
