import { createServerFn } from "@tanstack/react-start"
import { and, eq, inArray } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { household, householdMember, person } from "#/db/schema"
import {
  diffMemberships,
  HouseholdNameSchema,
  joinHousehold,
  leaveHousehold,
  MoveHouseholdSchema,
  moveMembership,
  setMainHousehold,
  type Membership,
} from "#/lib/household-edit"
import { assertCan, canEditPeople } from "#/permissions/people-permissions"
import { requirePeopleEditor } from "#/server/require-people-editor"
import { householdWithMembers } from "#/server/household.query"
import type { Tx } from "#/server/transaction"

// Changing households. Every function needs the editor action (the middleware), validates its input
// again, and stamps `updatedBy` with the signed-in user's name from the session. The rules for what
// a person's memberships become live in `#/lib/household-edit`; this file reads them, applies the
// rule and saves the difference, all in one transaction.

const Id = v.pipe(v.string(), v.uuid())

async function loadMemberships(tx: Tx, personId: string): Promise<Membership[]> {
  return tx
    .select({ householdId: householdMember.householdId, isMain: householdMember.isMain })
    .from(householdMember)
    .where(eq(householdMember.personId, personId))
}

/** Saves the difference between a person's stored memberships and the ones they should have. */
async function saveMemberships(tx: Tx, personId: string, wanted: Membership[], by: string) {
  const stored = await loadMemberships(tx, personId)
  const { add, remove, changeMain } = diffMemberships(stored, wanted)
  const now = new Date()
  // Removing and un-marking first, so the one-main-per-person index is never broken half way.
  if (remove.length) {
    await tx
      .delete(householdMember)
      .where(
        and(eq(householdMember.personId, personId), inArray(householdMember.householdId, remove)),
      )
  }
  for (const row of changeMain.filter((m) => !m.isMain)) {
    await tx
      .update(householdMember)
      .set({ isMain: false, updatedAt: now, updatedBy: by })
      .where(
        and(
          eq(householdMember.personId, personId),
          eq(householdMember.householdId, row.householdId),
        ),
      )
  }
  for (const row of changeMain.filter((m) => m.isMain)) {
    await tx
      .update(householdMember)
      .set({ isMain: true, updatedAt: now, updatedBy: by })
      .where(
        and(
          eq(householdMember.personId, personId),
          eq(householdMember.householdId, row.householdId),
        ),
      )
  }
  if (add.length) {
    await tx.insert(householdMember).values(
      add.map((m) => ({
        personId,
        householdId: m.householdId,
        isMain: m.isMain,
        createdAt: now,
        createdBy: by,
        updatedAt: now,
        updatedBy: by,
      })),
    )
  }
  return remove
}

/** A household's primary contact has to be one of its members: when they leave, it has none. */
async function releasePrimaryContact(
  tx: Tx,
  householdIds: readonly string[],
  personId: string,
  by: string,
) {
  if (householdIds.length === 0) return
  await tx
    .update(household)
    .set({ primaryContactId: null, updatedAt: new Date(), updatedBy: by })
    .where(and(inArray(household.id, [...householdIds]), eq(household.primaryContactId, personId)))
}

async function assertHouseholdExists(tx: Tx, householdId: string) {
  const [found] = await tx
    .select({ id: household.id })
    .from(household)
    .where(eq(household.id, householdId))
  if (!found) throw new Error("That household could not be found")
}

async function assertPersonExists(tx: Tx, personId: string) {
  const [found] = await tx.select({ id: person.id }).from(person).where(eq(person.id, personId))
  if (!found) throw new Error("That person could not be found")
}

/**
 * Moves a person out of one household and into another, an existing one or a new one made now
 * (named, with this person as its primary contact). Others from the old household, such as their
 * children, can come along; anyone listed who is not in the old household is ignored. The new
 * household takes the place of the old one, including as the person's main household. A primary
 * contact who leaves is cleared from the old household.
 */
export const moveHousehold = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(MoveHouseholdSchema)
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canEditPeople)
    const by = context.person.name
    const now = new Date()
    const householdId = await db.transaction(async (tx) => {
      await assertPersonExists(tx, data.personId)
      if (data.fromHouseholdId) await assertHouseholdExists(tx, data.fromHouseholdId)

      let toId: string
      if ("householdId" in data.destination) {
        toId = data.destination.householdId
        await assertHouseholdExists(tx, toId)
      } else {
        const [created] = await tx
          .insert(household)
          .values({
            name: data.destination.newName,
            primaryContactId: data.personId,
            createdAt: now,
            createdBy: by,
            updatedAt: now,
            updatedBy: by,
          })
          .returning({ id: household.id })
        if (!created) throw new Error("The household could not be created")
        toId = created.id
      }
      if (toId === data.fromHouseholdId)
        throw new Error("That is the household they are already in")

      // The person always moves; the others only if they really are in the old household.
      const alongside = [...new Set(data.alsoMoveIds)].filter((id) => id !== data.personId)
      const moving = [data.personId]
      if (data.fromHouseholdId && alongside.length) {
        const members = await tx
          .select({ personId: householdMember.personId })
          .from(householdMember)
          .where(
            and(
              eq(householdMember.householdId, data.fromHouseholdId),
              inArray(householdMember.personId, alongside),
            ),
          )
        moving.push(...members.map((member) => member.personId))
      }

      for (const id of moving) {
        const current = await loadMemberships(tx, id)
        await saveMemberships(tx, id, moveMembership(current, data.fromHouseholdId, toId), by)
        if (data.fromHouseholdId) await releasePrimaryContact(tx, [data.fromHouseholdId], id, by)
      }
      return toId
    })
    return { householdId }
  })

/** Adds a person to a household as well as any they are already in (a first household becomes their main one). */
export const addToHousehold = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(v.object({ personId: Id, householdId: Id }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canEditPeople)
    const by = context.person.name
    await db.transaction(async (tx) => {
      await assertPersonExists(tx, data.personId)
      await assertHouseholdExists(tx, data.householdId)
      const current = await loadMemberships(tx, data.personId)
      await saveMemberships(tx, data.personId, joinHousehold(current, data.householdId), by)
    })
    return { ok: true as const }
  })

/**
 * Takes a person out of one household (they keep any others). If it was their main household,
 * another becomes main; if they were its primary contact, it is left with none.
 */
export const removeFromHousehold = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(v.object({ personId: Id, householdId: Id }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canEditPeople)
    const by = context.person.name
    await db.transaction(async (tx) => {
      await assertPersonExists(tx, data.personId)
      const current = await loadMemberships(tx, data.personId)
      await saveMemberships(tx, data.personId, leaveHousehold(current, data.householdId), by)
      await releasePrimaryContact(tx, [data.householdId], data.personId, by)
    })
    return { ok: true as const }
  })

/** Chooses which of a person's households is their main one. */
export const makeMainHousehold = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(v.object({ personId: Id, householdId: Id }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canEditPeople)
    await db.transaction(async (tx) => {
      const current = await loadMemberships(tx, data.personId)
      await saveMemberships(
        tx,
        data.personId,
        setMainHousehold(current, data.householdId),
        context.person.name,
      )
    })
    return { ok: true as const }
  })

/** Makes one member of a household its primary contact. They must already be a member. */
export const setPrimaryContact = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(v.object({ householdId: Id, personId: Id }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canEditPeople)
    const [member] = await db
      .select({ id: householdMember.personId })
      .from(householdMember)
      .where(
        and(
          eq(householdMember.personId, data.personId),
          eq(householdMember.householdId, data.householdId),
        ),
      )
    if (!member) throw new Error("The primary contact must be a member of the household")

    await db
      .update(household)
      .set({
        primaryContactId: data.personId,
        updatedAt: new Date(),
        updatedBy: context.person.name,
      })
      .where(eq(household.id, data.householdId))
    return { ok: true as const }
  })

/** Renames a household. The name is validated again here and `updatedBy` is the signed-in user. */
export const renameHousehold = createServerFn({ method: "POST" })
  .middleware([requirePeopleEditor])
  .validator(v.object({ householdId: Id, name: HouseholdNameSchema }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canEditPeople)
    const changed = await db
      .update(household)
      .set({ name: data.name, updatedAt: new Date(), updatedBy: context.person.name })
      .where(eq(household.id, data.householdId))
      .returning({ id: household.id })
    if (changed.length === 0) throw new Error("That household could not be found")
    return { ok: true as const }
  })

/** A household and its people, for its edit page. */
export const getHousehold = createServerFn({ method: "GET" })
  .middleware([requirePeopleEditor])
  .validator(v.object({ householdId: Id }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canEditPeople)
    return householdWithMembers(data.householdId)
  })
