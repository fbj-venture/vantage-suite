import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { person } from "#/db/schema"
import { assertCan, canViewPeople } from "#/permissions/people-permissions"
import { requirePeopleViewer } from "./require-people-viewer"

/**
 * The details held in the person table itself, for the short "person details" dialog. No contact
 * details, household or medical notes: those are other tables, or sensitive, and are only read by
 * the full details in the People app. Needs the viewer action in People. Null when not found.
 */
export const getPersonSummary = createServerFn({ method: "GET" })
  .middleware([requirePeopleViewer])
  .validator(v.object({ personId: v.pipe(v.string(), v.uuid()) }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canViewPeople)
    const [row] = await db
      .select({
        id: person.id,
        prefix: person.prefix,
        firstName: person.firstName,
        nickname: person.nickname,
        middleName: person.middleName,
        lastName: person.lastName,
        birthYear: person.birthYear,
        birthMonth: person.birthMonth,
        birthDay: person.birthDay,
        anniversary: person.anniversary,
        gender: person.gender,
        maritalStatus: person.maritalStatus,
        isChild: person.isChild,
        isActive: person.isActive,
        isAttendee: person.isAttendee,
        phone: person.phone,
        email: person.email,
      })
      .from(person)
      .where(eq(person.id, data.personId))
    return row ?? null
  })

export type PersonSummary = NonNullable<Awaited<ReturnType<typeof getPersonSummary>>>
