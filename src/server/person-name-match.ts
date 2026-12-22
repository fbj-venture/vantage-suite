import { and, ilike, or } from "drizzle-orm"

import { person } from "#/db/schema"
import { escapeLike } from "#/lib/search-text"

/**
 * The name condition shared by the people searches: every term must be part of at least one of
 * the first, middle, nick or last name. Give it at least one term (see `searchTerms`).
 */
export const matchesEveryName = (terms: string[]) =>
  and(
    ...terms.map((term) => {
      const pattern = `%${escapeLike(term)}%`
      return or(
        ilike(person.firstName, pattern),
        ilike(person.middleName, pattern),
        ilike(person.nickname, pattern),
        ilike(person.lastName, pattern),
      )
    }),
  )
