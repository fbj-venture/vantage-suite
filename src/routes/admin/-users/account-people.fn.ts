import { createServerFn } from "@tanstack/react-start"
import * as v from "valibot"

import { db } from "#/db"
import { prefillFromPerson } from "#/lib/account-link"
import { SEARCH_MAX_LENGTH, searchTerms } from "#/lib/search-text"
import { accountPeopleQuery } from "#/server/account-people.query"
import { requireAdmin } from "#/server/require-admin"

/**
 * People an admin can make an account for: active adult attendees whose names match. `hasAccount`
 * is true when they are linked to one, or an account already uses their email. When linking an
 * existing account, pass its `userId`: that account's own email does not count.
 */
export const searchAccountPeople = createServerFn({ method: "GET" })
  .middleware([requireAdmin])
  .validator(
    v.object({
      query: v.pipe(v.string(), v.maxLength(SEARCH_MAX_LENGTH * 4)),
      userId: v.optional(v.string()),
    }),
  )
  .handler(async ({ data }) => {
    const terms = searchTerms(data.query)
    if (terms.length === 0) return []

    const rows = await accountPeopleQuery(db, terms)

    return rows.map(({ id, linkedUserId, emailUserId, ...fields }) => ({
      id,
      hasAccount: linkedUserId !== null || (emailUserId !== null && emailUserId !== data.userId),
      ...prefillFromPerson(fields),
    }))
  })

export type AccountPerson = Awaited<ReturnType<typeof searchAccountPeople>>[number]
