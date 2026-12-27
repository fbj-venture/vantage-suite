import { and, eq, gt, isNull } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { calendarEvent } from "#/calendar"
import { account, notification, notificationItem, person, service, userPerson } from "#/db/schema"
import { shortName } from "#/lib/person-format"
import type { Tx } from "./transaction"

/* The one-off link in a notification. Anyone holding it may call these. */

type Db<T extends Record<string, unknown>> = NodePgDatabase<T> | Tx

export async function findLink<T extends Record<string, unknown>>(db: Db<T>, hash: string) {
  const [found] = await db.select().from(notification).where(eq(notification.tokenHash, hash))
  return found
}

export const isLive = (link: { usedAt: Date | null; expiresAt: Date | null }, now: Date) =>
  !link.usedAt && !!link.expiresAt && link.expiresAt > now

/**
 * Marks a live link used, in one statement so it works only once. Gives the account it was for,
 * and whether that already has a password; null when the link is spent, expired or unknown.
 */
export async function useLink<T extends Record<string, unknown>>(
  db: Db<T>,
  hash: string,
  now: Date,
) {
  const [used] = await db
    .update(notification)
    .set({ usedAt: now })
    .where(
      and(
        eq(notification.tokenHash, hash),
        isNull(notification.usedAt),
        gt(notification.expiresAt, now),
      ),
    )
    .returning({ personId: notification.personId })
  if (!used) return null
  const [linked] = await db
    .select({ userId: userPerson.userId })
    .from(userPerson)
    .where(eq(userPerson.personId, used.personId))
  if (!linked) return null
  const [credential] = await db
    .select({ password: account.password })
    .from(account)
    .where(and(eq(account.userId, linked.userId), eq(account.providerId, "credential")))
  return { userId: linked.userId, hasPassword: !!credential?.password }
}

/** What a sent email said, to send it again with a fresh link. */
export async function emailAgain<T extends Record<string, unknown>>(db: Db<T>, hash: string) {
  const link = await findLink(db, hash)
  if (!link) return null
  const [about] = await db
    .select({ title: service.title, startsAt: calendarEvent.startsAt })
    .from(service)
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .where(eq(service.id, link.serviceId))
  const [linked] = await db
    .select({ userId: userPerson.userId })
    .from(userPerson)
    .where(eq(userPerson.personId, link.personId))
  const items = await db
    .select({
      personId: notificationItem.personId,
      team: notificationItem.team,
      role: notificationItem.role,
      startsAt: notificationItem.startsAt,
      firstName: person.firstName,
      nickname: person.nickname,
      lastName: person.lastName,
    })
    .from(notificationItem)
    .innerJoin(person, eq(person.id, notificationItem.personId))
    .where(eq(notificationItem.notificationId, link.id))
  const [recipient] = await db
    .select({
      firstName: person.firstName,
      nickname: person.nickname,
      lastName: person.lastName,
    })
    .from(person)
    .where(eq(person.id, link.personId))
  if (!about || !linked || !recipient) return null
  return {
    link,
    service: about,
    recipientName: shortName(recipient),
    lines: items.map(({ firstName, nickname, lastName, ...item }) => ({
      ...item,
      name: shortName({ firstName, nickname, lastName }),
      why: null,
    })),
  }
}
