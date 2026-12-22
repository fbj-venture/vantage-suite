import { and, asc, eq, sql } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { person, user, userPerson } from "#/db/schema"
import { matchesEveryName } from "./person-name-match"

/**
 * Active adult attendees matching the search terms, each with the account they are linked to and
 * any account using their email (null when none). Joins, not subqueries in `sql`: there drizzle
 * can drop the table names, and `user.email = person.email` turns into `email = email`.
 */
export const accountPeopleQuery = <T extends Record<string, unknown>>(
  db: NodePgDatabase<T>,
  terms: string[],
) =>
  db
    .select({
      id: person.id,
      firstName: person.firstName,
      nickname: person.nickname,
      lastName: person.lastName,
      email: person.email,
      linkedUserId: userPerson.userId,
      emailUserId: user.id,
    })
    .from(person)
    .leftJoin(userPerson, eq(userPerson.personId, person.id))
    // Account emails are unique and stored lower-cased, so this adds no rows.
    .leftJoin(user, eq(user.email, sql`lower(${person.email})`))
    .where(
      and(
        matchesEveryName(terms),
        eq(person.isActive, true),
        eq(person.isAttendee, true),
        eq(person.isChild, false),
      ),
    )
    .orderBy(asc(person.lastName), asc(person.firstName))
    .limit(8)
