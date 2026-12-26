import { drizzle } from "drizzle-orm/node-postgres"
import { describe, expect, it } from "vite-plus/test"

import { searchPeopleQuery, upcomingUsesQuery } from "./templates.query"

// Builds the SQL only; nothing connects to a database.
const db = drizzle.mock({ casing: "snake_case" })
const id = "01900000-0000-7000-8000-000000000000"

describe("searchPeopleQuery", () => {
  it("offers active people, children included", () => {
    const { sql } = searchPeopleQuery(db, ["sam"]).toSQL()
    const where = sql.slice(sql.indexOf(" where "))
    expect(where).toContain('"is_active"')
    expect(where).not.toContain('"is_child"')
  })
})

describe("upcomingUsesQuery", () => {
  it("finds services by template, and by the roles they were filled from", () => {
    const { sql } = upcomingUsesQuery(db, { templateId: id, roleIds: [id] }, new Date()).toSQL()
    expect(sql).toContain('"serving"."service"."template_id" = $')
    expect(sql).toContain('"source_role_id" in')
    expect(sql).toContain('"starts_at" >= $')
  })
})
