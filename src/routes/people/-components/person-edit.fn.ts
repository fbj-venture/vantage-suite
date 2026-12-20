import { createServerFn } from "@tanstack/react-start"
import { and, asc, eq, ilike, ne } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { address, email, household, person, phone } from "#/db/schema"
import {
  ContactsSchema,
  DatesSchema,
  defaultContactCopies,
  NamesSchema,
  PersonalSchema,
  planContactChanges,
} from "#/lib/person-edit"
import {
  assertCan,
  canDeletePeopleData,
  canEditMedicalNotes,
  canEditPeople,
} from "#/permissions/people-permissions"
import type { PeopleAbility } from "#/permissions/people-permissions"
import { requirePeopleEditor } from "#/server/require-people-editor"
import { escapeLike, SEARCH_MAX_LENGTH } from "../-dashboard/search-text"

const PersonId = v.pipe(v.string(), v.uuid())

// Every function here: the caller must hold the editor action (the middleware), the values are
// validated again with the same schema the dialog uses, and `updatedBy` is the signed-in user's
// name from the session, never anything the client sends.

/** What the editor middleware gives a handler: who is acting, and what they may do. */
type EditContext = { person: { name: string }; ability: PeopleAbility }

/**
 * Changes some of a person's own fields and stamps the change: `updatedAt` (now) and `updatedBy`
 * (the signed-in user's name). Every tab that saves person fields goes through here.
 */
async function updatePerson(
  context: EditContext,
  personId: string,
  fields: Partial<typeof person.$inferInsert>,
) {
  assertCan(context.ability, canEditPeople)
  const changed = await db
    .update(person)
    .set({ ...fields, updatedAt: new Date(), updatedBy: context.person.name })
    .where(eq(person.id, personId))
    .returning({ id: person.id })
  if (changed.length === 0) throw new Error("That person could not be found")
  return { ok: true as const }
}

/** Saves the Names tab: prefix, first, nick, middle and last name. */
export const updatePersonNames = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(v.object({ personId: PersonId, values: NamesSchema }))
  .handler(({ data, context }) => updatePerson(context, data.personId, data.values))

/** Saves the Dates tab: birth date, marital status and anniversary. */
export const updatePersonDates = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(v.object({ personId: PersonId, values: DatesSchema }))
  .handler(({ data, context }) => updatePerson(context, data.personId, data.values))

/**
 * Saves the Personal tab: gender, the child, active and attendee flags, and the medical notes.
 * Medical notes are only changed by someone who may read them; for anyone else the field is left
 * alone, whatever was sent.
 */
export const updatePersonPersonal = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(v.object({ personId: PersonId, values: PersonalSchema }))
  .handler(({ data, context }) => {
    const { medicalNotes, ...rest } = data.values
    return updatePerson(context, data.personId, {
      ...rest,
      ...(canEditMedicalNotes(context.ability) ? { medicalNotes } : {}),
    })
  })

/**
 * Saves the Phones, Emails or Addresses tab: the whole set of that kind of contact (a tab sends
 * only its own kind) in one transaction, so a failure leaves nothing half saved. Rows with no id are added, rows with an id
 * are updated and stored rows left out are deleted (which needs `all`). The person's main phone
 * and email (copies kept on the person row) follow the rows marked as main.
 */
export const saveContacts = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(v.object({ personId: PersonId, contacts: ContactsSchema }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canEditPeople)
    const { personId, contacts } = data
    const by = context.person.name
    const now = new Date()

    await db.transaction(async (tx) => {
      const [owner] = await tx.select({ id: person.id }).from(person).where(eq(person.id, personId))
      if (!owner) throw new Error("That person could not be found")

      const stored = {
        phones: await tx.select({ id: phone.id }).from(phone).where(eq(phone.personId, personId)),
        emails: await tx.select({ id: email.id }).from(email).where(eq(email.personId, personId)),
        addresses: await tx
          .select({ id: address.id })
          .from(address)
          .where(eq(address.personId, personId)),
      }
      // A kind that was not sent is left exactly as it is: an empty plan changes nothing.
      const plan = <T extends { id?: string | null }>(
        ids: { id: string }[],
        rows: readonly T[] | undefined,
      ) =>
        rows
          ? planContactChanges(
              ids.map((row) => row.id),
              rows,
            )
          : planContactChanges([], [] as T[])
      const plans = {
        phones: plan(stored.phones, contacts.phones),
        emails: plan(stored.emails, contacts.emails),
        addresses: plan(stored.addresses, contacts.addresses),
      }
      const removing =
        plans.phones.remove.length + plans.emails.remove.length + plans.addresses.remove.length
      // Deleting needs more than editing.
      if (removing > 0) assertCan(context.ability, canDeletePeopleData)

      // Removing first, so a number that is moved to another row of the same person does not clash with the unique index.
      for (const id of plans.phones.remove) await tx.delete(phone).where(eq(phone.id, id))
      for (const id of plans.emails.remove) await tx.delete(email).where(eq(email.id, id))
      for (const id of plans.addresses.remove) await tx.delete(address).where(eq(address.id, id))

      for (const row of plans.phones.update) {
        await tx
          .update(phone)
          .set({ label: row.label, number: row.number, updatedAt: now, updatedBy: by })
          .where(and(eq(phone.id, row.id), eq(phone.personId, personId)))
      }
      for (const row of plans.emails.update) {
        await tx
          .update(email)
          .set({ label: row.label, address: row.address, updatedAt: now, updatedBy: by })
          .where(and(eq(email.id, row.id), eq(email.personId, personId)))
      }
      for (const { id, ...row } of plans.addresses.update) {
        await tx
          .update(address)
          .set({ ...row, updatedAt: now, updatedBy: by })
          .where(and(eq(address.id, id), eq(address.personId, personId)))
      }

      if (plans.phones.insert.length) {
        await tx.insert(phone).values(
          plans.phones.insert.map(({ label, number }) => ({
            personId,
            label,
            number,
            createdAt: now,
            createdBy: by,
            updatedAt: now,
            updatedBy: by,
          })),
        )
      }
      if (plans.emails.insert.length) {
        await tx.insert(email).values(
          plans.emails.insert.map(({ label, address: value }) => ({
            personId,
            label,
            address: value,
            createdAt: now,
            createdBy: by,
            updatedAt: now,
            updatedBy: by,
          })),
        )
      }
      if (plans.addresses.insert.length) {
        await tx.insert(address).values(
          plans.addresses.insert.map(({ id: _id, ...row }) => ({
            ...row,
            personId,
            createdAt: now,
            createdBy: by,
            updatedAt: now,
            updatedBy: by,
          })),
        )
      }

      // The person row holds copies of the default phone and email, so keep them in step. Only the
      // kinds that were sent are touched; every save is stamped on the person too.
      await tx
        .update(person)
        .set({
          ...defaultContactCopies(contacts),
          updatedAt: now,
          updatedBy: by,
        })
        .where(eq(person.id, personId))
    })
    return { ok: true as const }
  })

/** Households whose name matches the search, for choosing one to move a person into. */
export const searchHouseholds = createServerFn({ method: "GET" })
  .middleware([requirePeopleEditor])
  .validator(v.object({ query: v.pipe(v.string(), v.trim(), v.maxLength(SEARCH_MAX_LENGTH * 4)) }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canEditPeople)
    if (data.query === "") return []
    return db
      .select({ id: household.id, name: household.name })
      .from(household)
      .where(ilike(household.name, `%${escapeLike(data.query)}%`))
      .orderBy(asc(household.name))
      .limit(8)
  })

/**
 * Puts a person in a household, or takes them out of theirs (`householdId` null). This is how
 * members are added and removed. If they were their old household's primary contact, that
 * household is left with none (the primary contact has to be one of its members).
 */
export const setPersonHousehold = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(v.object({ personId: PersonId, householdId: v.nullable(PersonId) }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canEditPeople)
    const by = context.person.name
    const now = new Date()
    await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ householdId: person.householdId })
        .from(person)
        .where(eq(person.id, data.personId))
      if (!current) throw new Error("That person could not be found")

      if (data.householdId) {
        const [target] = await tx
          .select({ id: household.id })
          .from(household)
          .where(eq(household.id, data.householdId))
        if (!target) throw new Error("That household could not be found")
      }
      if (current.householdId === data.householdId) return

      if (current.householdId) {
        await tx
          .update(household)
          .set({ primaryContactId: null, updatedAt: now, updatedBy: by })
          .where(
            and(
              eq(household.id, current.householdId),
              eq(household.primaryContactId, data.personId),
            ),
          )
      }
      await tx
        .update(person)
        .set({ householdId: data.householdId, updatedAt: now, updatedBy: by })
        .where(eq(person.id, data.personId))
    })
    return { ok: true as const }
  })

/** Makes one member of a household its primary contact. They must already be a member. */
export const setPrimaryContact = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(v.object({ householdId: PersonId, personId: PersonId }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canEditPeople)
    const [member] = await db
      .select({ id: person.id })
      .from(person)
      .where(and(eq(person.id, data.personId), eq(person.householdId, data.householdId)))
    if (!member) throw new Error("The primary contact must be a member of the household")

    await db
      .update(household)
      .set({
        primaryContactId: data.personId,
        updatedAt: new Date(),
        updatedBy: context.person.name,
      })
      .where(and(eq(household.id, data.householdId), ne(household.primaryContactId, data.personId)))
    return { ok: true as const }
  })
