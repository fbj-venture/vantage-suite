import { createServerFn } from "@tanstack/react-start"
import { asc, desc, eq, inArray } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { address, email, household, householdMember, person, phone } from "#/db/schema"
import {
  assertCan,
  canEditPeople,
  canEditPhoto,
  canReadMedicalNotes,
  canViewPeople,
} from "#/permissions/people-permissions"
import { isOwnPerson } from "#/server/own-person"
import { requirePeopleViewer } from "#/server/require-people-viewer"
import { fileUrl } from "#/server/storage"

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
        photoKey: person.photoKey,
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

    // Every household the person belongs to, their main one first, each with its members.
    const homes = await db
      .select({
        id: household.id,
        name: household.name,
        primaryContactId: household.primaryContactId,
        isMain: householdMember.isMain,
      })
      .from(householdMember)
      .innerJoin(household, eq(household.id, householdMember.householdId))
      .where(eq(householdMember.personId, row.id))
      .orderBy(desc(householdMember.isMain), asc(household.name))
    const memberRows = homes.length
      ? await db
          .select({
            householdId: householdMember.householdId,
            id: person.id,
            firstName: person.firstName,
            nickname: person.nickname,
            lastName: person.lastName,
            isChild: person.isChild,
            isActive: person.isActive,
            photoThumbnail: person.photoThumbnail,
          })
          .from(householdMember)
          .innerJoin(person, eq(person.id, householdMember.personId))
          .where(
            inArray(
              householdMember.householdId,
              homes.map((home) => home.id),
            ),
          )
          .orderBy(asc(person.isChild), asc(person.lastName), asc(person.firstName))
      : []
    const households = homes.map((home) => ({
      ...home,
      members: memberRows
        .filter((member) => member.householdId === home.id)
        .map(({ householdId: _householdId, ...member }) => member),
    }))

    // Left out of the result on purpose: the audit columns of the contact rows, which the screens
    // do not show.
    const { photoKey, ...personFields } = row
    const isOwn = await isOwnPerson(context.person.id, row.id)
    return {
      ...personFields,
      photoUrl: photoKey ? await fileUrl(photoKey) : null,
      canEditPhoto: canEditPhoto(context.ability, isOwn),
      medicalNotes,
      canEdit: canEditPeople(context.ability),
      households,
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
