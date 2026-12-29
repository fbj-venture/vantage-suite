import { createServerFn } from "@tanstack/react-start"
import { and, desc, eq } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { person, recentPerson } from "#/db/schema"
import { shortName } from "#/lib/person-format"
import { assertCan, canViewPeople } from "#/permissions/people-permissions"
import { recentLimitFor, recordRecentPerson } from "#/server/recent-people"
import { requirePeopleViewer } from "#/server/require-people-viewer"

// The signed-in user's own list only: every query here filters on the user from the session (set
// by requirePeopleViewer), never on anything the client sends.

/** The people the user last selected from search results, newest first, with their names. */
export const listRecentPeople = createServerFn({ method: "GET" })
  .middleware([requirePeopleViewer])
  .handler(async ({ context }) => {
    assertCan(context.ability, canViewPeople)
    const limit = await recentLimitFor(context.person.id)
    const rows = await db
      .select({
        id: person.id,
        firstName: person.firstName,
        nickname: person.nickname,
        lastName: person.lastName,
        isActive: person.isActive,
        photoThumbnail: person.photoThumbnail,
      })
      .from(recentPerson)
      .innerJoin(person, eq(person.id, recentPerson.personId))
      .where(eq(recentPerson.userId, context.person.id))
      .orderBy(desc(recentPerson.selectedAt))
      .limit(limit)

    return rows.map(({ firstName, nickname, lastName, ...rest }) => ({
      ...rest,
      name: shortName({ firstName, nickname, lastName }),
    }))
  })

export type RecentPerson = Awaited<ReturnType<typeof listRecentPeople>>[number]

/**
 * Records that the user selected a person from their search results. Selecting someone already in
 * the list moves them to the top instead of adding them twice. Anything beyond the newest few (the
 * user's limit) is deleted. An unknown person is ignored.
 */
export const recordSelectedPerson = createServerFn({ method: "POST" })
  .middleware([requirePeopleViewer])
  .validator(v.object({ personId: v.pipe(v.string(), v.uuid()) }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canViewPeople)
    const [exists] = await db
      .select({ id: person.id })
      .from(person)
      .where(eq(person.id, data.personId))
    if (!exists) return { ok: true as const }

    await recordRecentPerson({
      userId: context.person.id,
      personId: data.personId,
      by: context.person.name,
    })

    return { ok: true as const }
  })

/** Removes one person from the user's list. */
export const removeRecentPerson = createServerFn({ method: "POST" })
  .middleware([requirePeopleViewer])
  .validator(v.object({ personId: v.pipe(v.string(), v.uuid()) }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canViewPeople)
    await db
      .delete(recentPerson)
      .where(
        and(eq(recentPerson.userId, context.person.id), eq(recentPerson.personId, data.personId)),
      )
    return { ok: true as const }
  })

/** Clears the user's whole list. */
export const clearRecentPeople = createServerFn({ method: "POST" })
  .middleware([requirePeopleViewer])
  .handler(async ({ context }) => {
    assertCan(context.ability, canViewPeople)
    await db.delete(recentPerson).where(eq(recentPerson.userId, context.person.id))
    return { ok: true as const }
  })
