import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { calendarEvent } from "#/calendar"
import {
  household,
  householdMember,
  notification,
  notificationItem,
  permission,
  person,
  service,
  serviceTeam,
  serviceTeamPerson,
  serviceTeamRole,
  user,
  userPerson,
} from "#/db/schema"
import { chosenEmails, planNotifications, type Member, type PlannedEmail } from "#/lib/notify-plan"
import { shortName } from "#/lib/person-format"
import { answeredBy } from "#/lib/answered-by"
import { recordBehalfReply } from "./behalf-reply"
import { assignmentUnavailable, unavailableOn } from "./blockout.query"
import type { Tx } from "./transaction"

/* What a service's notifications are built from. Callers check permissions. */

type Db<T extends Record<string, unknown>> = NodePgDatabase<T> | Tx

export type NotifyStatus = "not-notified" | "waiting" | "accepted" | "declined"

const rosterOf = <T extends Record<string, unknown>>(db: Db<T>, serviceId: string) =>
  db
    .select({
      assignmentId: serviceTeamPerson.id,
      personId: serviceTeamPerson.personId,
      team: serviceTeam.name,
      role: serviceTeamRole.name,
      reply: serviceTeamPerson.reply,
    })
    .from(serviceTeamPerson)
    .innerJoin(serviceTeamRole, eq(serviceTeamRole.id, serviceTeamPerson.teamRoleId))
    .innerJoin(serviceTeam, eq(serviceTeam.id, serviceTeamPerson.teamId))
    .where(eq(serviceTeam.serviceId, serviceId))
    .orderBy(asc(serviceTeam.position), asc(serviceTeamRole.id))

/** What has already been sent about a service. Failed sends do not count. */
const toldAbout = <T extends Record<string, unknown>>(db: Db<T>, serviceId: string) =>
  db
    .select({
      recipientId: notification.personId,
      personId: notificationItem.personId,
      team: notificationItem.team,
      role: notificationItem.role,
      startsAt: notificationItem.startsAt,
    })
    .from(notificationItem)
    .innerJoin(notification, eq(notification.id, notificationItem.notificationId))
    .where(and(eq(notification.serviceId, serviceId), isNotNull(notification.sentAt)))

const findService = async <T extends Record<string, unknown>>(db: Db<T>, serviceId: string) => {
  const [found] = await db
    .select({ id: service.id, title: service.title, startsAt: calendarEvent.startsAt })
    .from(service)
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .where(eq(service.id, serviceId))
  return found
}

/** Where each person on the roster stands, by assignment. */
export async function notifyStatuses<T extends Record<string, unknown>>(
  db: Db<T>,
  serviceId: string,
) {
  const found = await findService(db, serviceId)
  if (!found) return {}
  const roster = await rosterOf(db, serviceId)
  const told = await toldAbout(db, serviceId)
  const key = (line: { personId: string; team: string; role: string }) =>
    JSON.stringify([line.personId, line.team, line.role])
  const notified = new Set(
    told.filter((t) => t.startsAt.getTime() === found.startsAt.getTime()).map(key),
  )
  const away = await unavailableOn(
    db,
    roster.map((line) => line.personId),
    found.startsAt,
  )
  return Object.fromEntries(
    roster.map((line): [string, NotifyStatus] => [
      line.assignmentId,
      line.personId in away
        ? "declined"
        : (line.reply ?? (notified.has(key(line)) ? "waiting" : "not-notified")),
    ]),
  )
}

/** Who answered for someone else, by assignment. Nobody for the person's own answer. */
export async function answeredByOthers<T extends Record<string, unknown>>(
  db: Db<T>,
  serviceId: string,
) {
  const rows = await db
    .select({
      id: serviceTeamPerson.id,
      reply: serviceTeamPerson.reply,
      updatedBy: serviceTeamPerson.updatedBy,
      accountName: user.name,
    })
    .from(serviceTeamPerson)
    .innerJoin(serviceTeam, eq(serviceTeam.id, serviceTeamPerson.teamId))
    .leftJoin(userPerson, eq(userPerson.personId, serviceTeamPerson.personId))
    .leftJoin(user, eq(user.id, userPerson.userId))
    .where(and(eq(serviceTeam.serviceId, serviceId), isNotNull(serviceTeamPerson.reply)))
  return Object.fromEntries(
    rows.flatMap((row): [string, string][] => {
      const name = answeredBy(row.reply, row.updatedBy, row.accountName)
      return name ? [[row.id, name]] : []
    }),
  )
}

/** Why acceptances were taken back, by assignment. */
export async function declineReasons<T extends Record<string, unknown>>(
  db: Db<T>,
  serviceId: string,
) {
  const rows = await db
    .select({ id: serviceTeamPerson.id, reason: serviceTeamPerson.declineReason })
    .from(serviceTeamPerson)
    .innerJoin(serviceTeam, eq(serviceTeam.id, serviceTeamPerson.teamId))
    .where(and(eq(serviceTeam.serviceId, serviceId), isNotNull(serviceTeamPerson.declineReason)))
  return Object.fromEntries(rows.map((row): [string, string] => [row.id, row.reason!]))
}

/** The emails a service's Notify button would send now, or null when it has gone. */
export async function notificationPlan<T extends Record<string, unknown>>(
  db: Db<T>,
  serviceId: string,
  again?: string,
) {
  const found = await findService(db, serviceId)
  if (!found) return null
  const roster = await rosterOf(db, serviceId)
  const told = await toldAbout(db, serviceId)
  const rostered = [...new Set(roster.map((line) => line.personId))]

  // The households of rostered children, their main one first.
  const childHomes = await db
    .select({
      childId: person.id,
      householdId: householdMember.householdId,
      primaryId: household.primaryContactId,
    })
    .from(person)
    .innerJoin(householdMember, eq(householdMember.personId, person.id))
    .innerJoin(household, eq(household.id, householdMember.householdId))
    .where(and(inArray(person.id, rostered), eq(person.isChild, true)))
    .orderBy(asc(person.id), sql`${householdMember.isMain} desc`)
  const homes = childHomes.filter((row, i) => childHomes[i - 1]?.childId !== row.childId)
  const members = await db
    .select({ householdId: householdMember.householdId, personId: householdMember.personId })
    .from(householdMember)
    .where(
      inArray(
        householdMember.householdId,
        homes.map((home) => home.householdId),
      ),
    )
  const households = homes.map((home) => ({
    childId: home.childId,
    primaryId: home.primaryId,
    adultIds: members
      .filter((m) => m.householdId === home.householdId && m.personId !== home.childId)
      .map((m) => m.personId),
  }))

  const rows = await db
    .select({
      id: person.id,
      firstName: person.firstName,
      nickname: person.nickname,
      lastName: person.lastName,
      email: person.email,
      isChild: person.isChild,
      isActive: person.isActive,
      isAttendee: person.isAttendee,
      accountEmail: user.email,
      banned: user.banned,
    })
    .from(person)
    .leftJoin(userPerson, eq(userPerson.personId, person.id))
    .leftJoin(user, eq(user.id, userPerson.userId))
    .where(inArray(person.id, [...rostered, ...households.flatMap((h) => h.adultIds)]))
  const people: Member[] = rows.map(({ firstName, nickname, lastName, banned, ...row }) => ({
    ...row,
    name: shortName({ firstName, nickname, lastName }),
    banned: banned ?? false,
  }))
  const addresses = people.flatMap((p) => p.email?.toLowerCase() ?? [])
  const accounts = await db
    .select({ email: user.email })
    .from(user)
    .where(inArray(sql`lower(${user.email})`, addresses))

  return {
    service: found,
    ...planNotifications({
      startsAt: found.startsAt,
      roster: roster.map((line) => ({ ...line, answered: line.reply !== null })),
      people,
      households,
      told,
      accountEmails: accounts.map((a) => a.email),
      again,
      unavailable: Object.keys(await unavailableOn(db, rostered, found.startsAt)),
    }),
  }
}

/** An editor records that someone said yes, without emailing them. */
export async function acceptAssignment<T extends Record<string, unknown>>(
  db: Db<T>,
  assignmentId: string,
  by: string,
) {
  if (await assignmentUnavailable(db, assignmentId)) {
    return { ok: false as const, error: "They are unavailable on that date." }
  }
  await db
    .update(serviceTeamPerson)
    .set({
      reply: "accepted",
      declineReason: null,
      repliedAt: new Date(),
      repliedBy: by,
      updatedBy: by,
    })
    .where(eq(serviceTeamPerson.id, assignmentId))
  await recordBehalfReply(db, assignmentId, by)
  return { ok: true as const }
}

/** Lets an account open Serving, keeping any levels it has. */
export const grantServingViewer = <T extends Record<string, unknown>>(db: Db<T>, userId: string) =>
  db
    .insert(permission)
    .values({ userId, serving: ["viewer"] })
    .onConflictDoUpdate({
      target: permission.userId,
      set: {
        serving: sql`case when 'viewer' = any(${permission.serving}) then ${permission.serving} else array_append(coalesce(${permission.serving}, '{}'), 'viewer') end`,
      },
    })

export type Outgoing = {
  email: PlannedEmail
  service: { title: string; startsAt: Date }
  token: string | null
}

export type SendDeps = {
  /** Makes an unverified account with no password, and gives its id. */
  createAccount: (name: string, email: string) => Promise<string>
  deliver: (message: Outgoing) => Promise<{ ok: true } | { ok: false; error: string }>
  newToken: () => { token: string; hash: string; expiresAt: Date }
}

/** Sends what the plan says, recording each email before it goes and how it went after. */
export async function sendNotifications<T extends Record<string, unknown>>(
  db: Db<T>,
  serviceId: string,
  by: string,
  deps: SendDeps,
  /** The recipients to send to; everyone due when left out. */
  only?: string[],
  /** A person to send to once more, told or not. */
  again?: string,
) {
  const plan = await notificationPlan(db, serviceId, again)
  if (!plan) return null
  const failed: { name: string; error: string }[] = []
  let sent = 0
  for (const email of chosenEmails(plan.emails, only)) {
    try {
      const link = email.account === "has" || email.account === "create" ? deps.newToken() : null
      if (link) {
        let userId: string
        if (email.account === "create") {
          userId = await deps.createAccount(email.recipientName, email.to.toLowerCase())
          await db.insert(userPerson).values({ userId, personId: email.recipientId, createdBy: by })
        } else {
          const [linked] = await db
            .select({ userId: userPerson.userId })
            .from(userPerson)
            .where(eq(userPerson.personId, email.recipientId))
          userId = linked.userId
        }
        await grantServingViewer(db, userId)
      }
      const [record] = await db
        .insert(notification)
        .values({
          serviceId,
          personId: email.recipientId,
          address: email.to,
          tokenHash: link?.hash,
          expiresAt: link?.expiresAt,
          createdBy: by,
          updatedBy: by,
        })
        .returning({ id: notification.id })
      await db.insert(notificationItem).values(
        email.lines.map((line) => ({
          notificationId: record.id,
          personId: line.personId,
          team: line.team,
          role: line.role,
          startsAt: plan.service.startsAt,
        })),
      )
      const result = await deps.deliver({
        email,
        service: plan.service,
        token: link?.token ?? null,
      })
      await db
        .update(notification)
        .set(result.ok ? { sentAt: new Date() } : { error: result.error })
        .where(eq(notification.id, record.id))
      if (result.ok) sent++
      else failed.push({ name: email.recipientName, error: result.error })
    } catch (error) {
      console.error("Could not notify", email.recipientId, error)
      failed.push({ name: email.recipientName, error: "Something went wrong." })
    }
  }
  return { sent, failed }
}
