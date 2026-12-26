import { drizzle } from "drizzle-orm/node-postgres"
import { describe, expect, it } from "vite-plus/test"

import { peopleWithSkillsQuery, suggestSkillsQuery } from "./skills.query"

// Builds the SQL only; nothing connects to a database.
const db = drizzle.mock({ casing: "snake_case" })
const id = "01900000-0000-7000-8000-000000000000"

describe("suggestSkillsQuery", () => {
  const { sql, params } = suggestSkillsQuery(db, "50%").toSQL()

  it("matches the typed text literally, and close spellings", () => {
    expect(params).toContain("%50\\%%")
    expect(sql).toContain('<% "people"."skill"."key"')
  })

  it("counts only active adults, without losing skills nobody active has", () => {
    expect(sql).toContain('left join "people"."person" on')
    expect(sql).toContain('"people"."person"."is_child" = $')
    expect(sql).toContain('count("people"."person"."id")')
  })
})

describe("peopleWithSkillsQuery", () => {
  const where = (includeInactive: boolean) => {
    const { sql } = peopleWithSkillsQuery(db, [id], includeInactive).toSQL()
    return sql.slice(sql.indexOf(" where "), sql.indexOf(" group by "))
  }

  it("never includes children", () => {
    expect(where(false)).toContain('"is_child"')
    expect(where(true)).toContain('"is_child"')
  })

  it("leaves inactive people out unless asked for", () => {
    expect(where(false)).toContain('"is_active"')
    expect(where(true)).not.toContain('"is_active"')
  })
})
