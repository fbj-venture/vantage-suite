import { createServerFn } from "@tanstack/react-start"
import { and, eq, isNotNull } from "drizzle-orm"

import { db } from "#/db"
import { person } from "#/db/schema"
import { birthdaysWithin, calendarDay } from "#/lib/birthdays"
import { shortName } from "#/lib/person-format"
import { assertCan, canViewPeople } from "#/permissions/people-permissions"
import { requirePeopleViewer } from "#/server/require-people-viewer"

/** Most birthdays returned, so the card stays a sensible length however big the church is. */
const BIRTHDAY_LIMIT = 100

/**
 * Active people whose birthday was in the last 2 days or falls in the next 30 (today included), earliest first. Only
 * what the card shows is read: the name, the birth date parts and whether they are active. The
 * dates are worked out here from today's date on the server.
 */
export const listBirthdays = createServerFn({ method: "GET" })
  .middleware([requirePeopleViewer])
  .handler(async ({ context }) => {
    assertCan(context.ability, canViewPeople)
    const rows = await db
      .select({
        id: person.id,
        firstName: person.firstName,
        nickname: person.nickname,
        lastName: person.lastName,
        birthYear: person.birthYear,
        birthMonth: person.birthMonth,
        birthDay: person.birthDay,
        photoThumbnail: person.photoThumbnail,
      })
      .from(person)
      .where(
        and(eq(person.isActive, true), isNotNull(person.birthMonth), isNotNull(person.birthDay)),
      )

    const people = rows.map(({ firstName, nickname, lastName, ...rest }) => ({
      ...rest,
      name: shortName({ firstName, nickname, lastName }),
    }))
    return birthdaysWithin(people, calendarDay(new Date())).slice(0, BIRTHDAY_LIMIT)
  })

export type Birthday = Awaited<ReturnType<typeof listBirthdays>>[number]
