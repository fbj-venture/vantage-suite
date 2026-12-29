import { createServerFn } from "@tanstack/react-start"
import { and, eq, isNotNull } from "drizzle-orm"

import { db } from "#/db"
import { household, householdMember, person } from "#/db/schema"
import { anniversariesWithin, combineHouseholdAnniversaries } from "#/lib/anniversaries"
import { calendarDay } from "#/lib/birthdays"
import { assertCan, canViewPeople } from "#/permissions/people-permissions"
import { requirePeopleViewer } from "#/server/require-people-viewer"

/** Most anniversaries returned, so the card stays a sensible length however big the church is. */
const ANNIVERSARY_LIMIT = 100

/**
 * Active people whose anniversary was in the last 2 days or falls in the next 30 (today included),
 * earliest first. People in the same household with the same anniversary are one row ("Ann & Bob
 * Smith"); the row opens the household's primary contact when they are one of them, otherwise the first. Only what the card shows is read: names, household
 * and the anniversary date. Dates are worked out from today's date on the server.
 */
export const listAnniversaries = createServerFn({ method: "GET" })
  .middleware([requirePeopleViewer])
  .handler(async ({ context }) => {
    assertCan(context.ability, canViewPeople)
    const rows = await db
      .select({
        id: person.id,
        householdId: householdMember.householdId,
        primaryContactId: household.primaryContactId,
        firstName: person.firstName,
        nickname: person.nickname,
        lastName: person.lastName,
        anniversary: person.anniversary,
        photoThumbnail: person.photoThumbnail,
      })
      .from(person)
      // A person with two households is grouped by their main one.
      .leftJoin(
        householdMember,
        and(eq(householdMember.personId, person.id), eq(householdMember.isMain, true)),
      )
      .leftJoin(household, eq(household.id, householdMember.householdId))
      .where(and(eq(person.isActive, true), isNotNull(person.anniversary)))

    const people = combineHouseholdAnniversaries(
      rows.map(({ firstName, nickname, lastName, ...rest }) => ({
        ...rest,
        first: nickname || firstName,
        last: lastName,
      })),
    )
    return anniversariesWithin(people, calendarDay(new Date())).slice(0, ANNIVERSARY_LIMIT)
  })

export type Anniversary = Awaited<ReturnType<typeof listAnniversaries>>[number]
