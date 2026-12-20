import { createServerFn } from "@tanstack/react-start"
import { and, asc, eq, ilike, or } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { person } from "#/db/schema"
import { assertCan, canViewPeople } from "#/permissions/people-permissions"
import { requirePeopleViewer } from "#/server/require-people-viewer"
import { shortName } from "#/lib/person-format"
import { escapeLike, SEARCH_MAX_LENGTH, searchTerms } from "./search-text"

/** Most matches returned, so the card stays short. */
export const SEARCH_RESULT_LIMIT = 8

/**
 * People whose names match the search. Every word must match the start of, or part of, at least
 * one of first, middle, nick or last name (so "ann smi" finds Ann Smith). Inactive people are
 * left out unless `includeInactive` is set, and are marked when they are included. Only what the card shows is selected: medical notes, contact details and
 * everything else are never read here.
 */
export const searchPeople = createServerFn({ method: "GET" })
  .middleware([requirePeopleViewer])
  .validator(
    v.object({
      query: v.pipe(v.string(), v.maxLength(SEARCH_MAX_LENGTH * 4)),
      includeInactive: v.optional(v.boolean(), false),
    }),
  )
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canViewPeople)
    const terms = searchTerms(data.query)
    if (terms.length === 0) return []

    const matchesEveryWord = and(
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

    const rows = await db
      .select({
        id: person.id,
        firstName: person.firstName,
        nickname: person.nickname,
        lastName: person.lastName,
        isActive: person.isActive,
      })
      .from(person)
      .where(
        data.includeInactive ? matchesEveryWord : and(matchesEveryWord, eq(person.isActive, true)),
      )
      .orderBy(asc(person.lastName), asc(person.firstName))
      .limit(SEARCH_RESULT_LIMIT)

    return rows.map(({ firstName, nickname, lastName, ...rest }) => ({
      ...rest,
      name: shortName({ firstName, nickname, lastName }),
    }))
  })

export type PersonSearchResult = Awaited<ReturnType<typeof searchPeople>>[number]
