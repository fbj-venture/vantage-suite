import { createServerFn } from "@tanstack/react-start"
import { asc, eq } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { address, email, household, person, phone } from "#/db/schema"
import {
  assertCan,
  canEditPeople,
  canReadMedicalNotes,
  canViewPeople,
} from "#/permissions/people-permissions"
import { requirePeopleViewer } from "#/server/require-people-viewer"

/**
 * Everything held about one person, for the person page and the full details dialog: the person row, their household
 * and its members, and their addresses, phone numbers and email addresses. Null when not found.
 *
 * Medical notes are the exception to "everything": they are sensitive, so they are only read, and
 * only sent to the browser, when the caller may read them (`canReadMedicalNotes`). Everyone else
 * gets `medicalNotes: null`, the same as a person with none. `canEdit` tells the screen whether to
 * offer an Edit button.
 */
export const getPersonDetails = createServerFn({ method: "GET" })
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
        householdId: person.householdId,
        createdAt: person.createdAt,
        createdBy: person.createdBy,
        updatedAt: person.updatedAt,
        updatedBy: person.updatedBy,
      })
      .from(person)
      .where(eq(person.id, data.personId))
    if (!row) return null

    let medicalNotes: string | null = null
    if (canReadMedicalNotes(context.ability)) {
      const [notes] = await db
        .select({ medicalNotes: person.medicalNotes })
        .from(person)
        .where(eq(person.id, data.personId))
      medicalNotes = notes?.medicalNotes ?? null
    }

    const [addresses, phones, emails] = await Promise.all([
      db.select().from(address).where(eq(address.personId, row.id)).orderBy(asc(address.label)),
      db.select().from(phone).where(eq(phone.personId, row.id)).orderBy(asc(phone.label)),
      db.select().from(email).where(eq(email.personId, row.id)).orderBy(asc(email.label)),
    ])

    let home: {
      id: string
      name: string
      primaryContactId: string | null
      members: {
        id: string
        firstName: string | null
        nickname: string | null
        lastName: string | null
        isChild: boolean
        isActive: boolean
      }[]
    } | null = null
    if (row.householdId) {
      const [found] = await db
        .select({
          id: household.id,
          name: household.name,
          primaryContactId: household.primaryContactId,
        })
        .from(household)
        .where(eq(household.id, row.householdId))
      if (found) {
        const members = await db
          .select({
            id: person.id,
            firstName: person.firstName,
            nickname: person.nickname,
            lastName: person.lastName,
            isChild: person.isChild,
            isActive: person.isActive,
          })
          .from(person)
          .where(eq(person.householdId, found.id))
          .orderBy(asc(person.isChild), asc(person.lastName), asc(person.firstName))
        home = { ...found, members }
      }
    }

    // Left out of the result on purpose: householdId (the household object carries it), and the
    // audit columns of the contact rows, which the dialog does not show.
    const { householdId: _householdId, ...personFields } = row
    return {
      ...personFields,
      medicalNotes,
      canEdit: canEditPeople(context.ability),
      household: home,
      addresses: addresses.map(
        ({ id, label, address1, address2, address3, city, province, postalCode, countryCode }) => ({
          id,
          label,
          // The separate parts, for editing; `lines` is the same address ready to display.
          address1,
          address2,
          address3,
          city,
          province,
          postalCode,
          countryCode,
          lines: [address1, address2, address3, city, province, postalCode, countryCode].filter(
            (line): line is string => Boolean(line),
          ),
        }),
      ),
      phones: phones.map(({ id, label, number }) => ({ id, label, number })),
      emails: emails.map(({ id, label, address: value }) => ({ id, label, address: value })),
    }
  })

export type PersonDetails = NonNullable<Awaited<ReturnType<typeof getPersonDetails>>>
