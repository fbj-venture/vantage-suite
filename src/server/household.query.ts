import { asc, eq } from "drizzle-orm"

import { db } from "#/db"
import { household, householdMember, person } from "#/db/schema"

/** A household and the people in it, adults first; null when there is none. */
export async function householdWithMembers(householdId: string) {
  const [home] = await db
    .select({
      id: household.id,
      name: household.name,
      primaryContactId: household.primaryContactId,
    })
    .from(household)
    .where(eq(household.id, householdId))
  if (!home) return null

  const members = await db
    .select({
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
    .where(eq(householdMember.householdId, householdId))
    .orderBy(asc(person.isChild), asc(person.firstName))
  return { ...home, members }
}
