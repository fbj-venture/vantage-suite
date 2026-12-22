import { createServerFn } from "@tanstack/react-start"
import { and, asc, sql, type AnyColumn } from "drizzle-orm"

import { db } from "#/db"
import { email, person, phone } from "#/db/schema"
import { AddPersonSchema, NameMatchSchema, nameMatchKey } from "#/lib/person-edit"
import { shortName } from "#/lib/person-format"
import { assertCan, canEditPeople } from "#/permissions/people-permissions"
import { recordRecentPerson } from "#/server/recent-people"
import { requirePeopleEditor } from "#/server/require-people-editor"

// Adding a person. Both functions need the editor action (the middleware), validate the names
// again with the same schema the dialog uses, and take the author from the session, never from
// anything the client sends.

/** The most people listed in the "someone with this name already exists" warning. */
const DUPLICATE_LIMIT = 5

/**
 * People who already have this name (first and last, ignoring case; a nickname alone is matched on
 * the nickname), so the dialog can warn before adding a duplicate. Inactive people count too.
 */
export const findPeopleWithName = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(NameMatchSchema)
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canEditPeople)
    const key = nameMatchKey(data)
    const clean = (column: AnyColumn) => sql`lower(btrim(coalesce(${column}, '')))`
    const sameName = key.nickname
      ? and(
          sql`${clean(person.firstName)} = ''`,
          sql`${clean(person.lastName)} = ''`,
          sql`${clean(person.nickname)} = ${key.nickname}`,
        )
      : and(
          sql`regexp_replace(${clean(person.firstName)}, '[[:space:]]+', ' ', 'g') = ${key.first}`,
          sql`regexp_replace(${clean(person.lastName)}, '[[:space:]]+', ' ', 'g') = ${key.last}`,
        )
    const rows = await db
      .select({
        id: person.id,
        firstName: person.firstName,
        nickname: person.nickname,
        lastName: person.lastName,
        birthYear: person.birthYear,
        birthMonth: person.birthMonth,
        birthDay: person.birthDay,
        isActive: person.isActive,
      })
      .from(person)
      .where(sameName)
      .orderBy(asc(person.lastName), asc(person.firstName))
      .limit(DUPLICATE_LIMIT)
    return rows.map((row) => ({
      id: row.id,
      name: shortName(row),
      birthYear: row.birthYear,
      birthMonth: row.birthMonth,
      birthDay: row.birthDay,
      isActive: row.isActive,
    }))
  })

/**
 * Adds a person with their names and, optionally, a phone number and an email address (the
 * database needs at least a first name, nickname or last name); everything else is filled in on
 * their edit page. A phone or email that is given becomes the person's default: it is saved as a
 * row in the phone or email table (labelled "mobile" and "home", as on the edit tabs) and copied
 * onto the person, all in one transaction. `createdBy` and `updatedBy` are the signed-in user's
 * name. The new person is active and not an attendee, and is added to the user's recent people.
 * Returns the new person's id.
 */
export const createPerson = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(AddPersonSchema)
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canEditPeople)
    const by = context.person.name
    const audit = { createdBy: by, updatedBy: by }
    const id = await db.transaction(async (tx) => {
      // `phone` and `email` on the person row are the copies of the default contact details.
      const [created] = await tx
        .insert(person)
        // A new person is active and not (yet) an attendee, stated here rather than left to the table defaults.
        .values({ ...data, isActive: true, isAttendee: false, ...audit })
        .returning({ id: person.id })
      if (!created) throw new Error("The person could not be added")
      if (data.phone) {
        await tx
          .insert(phone)
          .values({ personId: created.id, label: "mobile", number: data.phone, ...audit })
      }
      if (data.email) {
        await tx
          .insert(email)
          .values({ personId: created.id, label: "home", address: data.email, ...audit })
      }
      // The person who added them finds them again in their recent people.
      await recordRecentPerson({ userId: context.person.id, personId: created.id, by }, tx)
      return created.id
    })
    return { id }
  })
