import { drizzle } from "drizzle-orm/node-postgres"
import { describe, expect, it } from "vite-plus/test"

import { accountPeopleQuery } from "./account-people.query"

describe("accountPeopleQuery", () => {
  // Builds the SQL only; nothing connects to a database.
  const { sql } = accountPeopleQuery(drizzle.mock({ casing: "snake_case" }), ["judge"]).toSQL()

  it("matches accounts against the person's own email and id", () => {
    expect(sql).toContain('"auth"."user"."email" = lower("people"."person"."email")')
    expect(sql).toContain('"auth"."user_person"."person_id" = "people"."person"."id"')
  })
})
