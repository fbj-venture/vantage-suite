import { and, asc, eq, inArray, sql } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { calendarEvent } from "#/calendar"
import { service, serviceTeam, serviceTeamRole } from "#/db/schema"
import { DEFAULT_ROLE_NAME } from "#/lib/template-rules"
import { lockServices } from "./service-detail.query"
import type { Result } from "./templates.query"
import type { Tx } from "./transaction"

/*
 * The lineup: listing services to show, and adding a team or role, found by name, to several of them
 * at once. Callers check permissions. Each change is all or nothing.
 */

/** Every service, past ones included, earliest first. */
export const lineupServicesQuery = <T extends Record<string, unknown>>(db: NodePgDatabase<T>) =>
  db
    .select({ id: service.id, title: service.title, startsAt: calendarEvent.startsAt })
    .from(service)
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .orderBy(asc(calendarEvent.startsAt), asc(service.title), asc(service.id))

/** A team, or one of its roles, by name. */
export type Part = { team: string; role?: string }

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/** The teams of these services, and their roles. */
async function rosters(tx: Tx, serviceIds: string[]) {
  const teams = await tx
    .select({
      id: serviceTeam.id,
      serviceId: serviceTeam.serviceId,
      name: serviceTeam.name,
      title: service.title,
    })
    .from(serviceTeam)
    .innerJoin(service, eq(service.id, serviceTeam.serviceId))
    .where(inArray(serviceTeam.serviceId, serviceIds))
  const roles = await tx
    .select({
      id: serviceTeamRole.id,
      teamId: serviceTeamRole.teamId,
      name: serviceTeamRole.name,
    })
    .from(serviceTeamRole)
    .where(
      inArray(
        serviceTeamRole.teamId,
        teams.map((team) => team.id),
      ),
    )
  return { teams, roles }
}

/**
 * Adds a team, or a role in one, to each of the services that lacks it. A missing team is made for
 * a role; a team added by itself starts with the unnamed role.
 */
export async function addAcross(
  tx: Tx,
  serviceIds: string[],
  { team, role }: Part,
  description: string | null,
  by: string,
): Promise<Result> {
  await lockServices(tx)
  const found = await rosters(tx, serviceIds)
  const audit = { createdBy: by, updatedBy: by }
  const services = await tx
    .select({ id: service.id })
    .from(service)
    .where(inArray(service.id, serviceIds))
  for (const { id: serviceId } of services) {
    let teamId = found.teams.find((row) => row.serviceId === serviceId && same(row.name, team))?.id
    const newTeam = !teamId
    if (!teamId) {
      const [{ position }] = await tx
        .select({ position: sql<number>`coalesce(max(${serviceTeam.position}), -1) + 1` })
        .from(serviceTeam)
        .where(and(eq(serviceTeam.serviceId, serviceId)))
      const [made] = await tx
        .insert(serviceTeam)
        .values({
          serviceId,
          name: team,
          description: role === undefined ? description : null,
          position,
          ...audit,
        })
        .returning({ id: serviceTeam.id })
      teamId = made.id
    }
    if (role === undefined) {
      if (newTeam) {
        await tx.insert(serviceTeamRole).values({ teamId, name: DEFAULT_ROLE_NAME, ...audit })
      }
      continue
    }
    if (found.roles.some((row) => row.teamId === teamId && same(row.name, role))) continue
    await tx.insert(serviceTeamRole).values({ teamId, name: role, description, ...audit })
  }
  return { ok: true }
}
