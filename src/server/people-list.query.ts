import { asc, desc, eq } from "drizzle-orm"

import { db } from "#/db"
import { household, householdMember, person } from "#/db/schema"
import type { ListedPerson } from "#/lib/people-list"

/**
 * Everyone, for the people list, which searches and filters them in the browser. Only what the list
 * uses is selected: medical notes and the rest are never read here.
 */
export async function listEveryone(): Promise<ListedPerson[]> {
  const [people, memberships] = await Promise.all([
    db
      .select({
        id: person.id,
        firstName: person.firstName,
        nickname: person.nickname,
        middleName: person.middleName,
        lastName: person.lastName,
        isChild: person.isChild,
        isActive: person.isActive,
        isAttendee: person.isAttendee,
        phone: person.phone,
        email: person.email,
        photoThumbnail: person.photoThumbnail,
      })
      .from(person),
    db
      .select({ personId: householdMember.personId, id: household.id, name: household.name })
      .from(householdMember)
      .innerJoin(household, eq(household.id, householdMember.householdId))
      // Main first.
      .orderBy(desc(householdMember.isMain), asc(household.name)),
  ])
  const households = new Map<string, string[]>()
  const main = new Map<string, string>()
  for (const { personId, id, name } of memberships) {
    if (!main.has(personId)) main.set(personId, id)
    households.set(personId, [...(households.get(personId) ?? []), name])
  }
  return people.map((p) => ({
    ...p,
    households: households.get(p.id) ?? [],
    householdId: main.get(p.id),
  }))
}
