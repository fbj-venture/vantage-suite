import { drizzle } from "drizzle-orm/node-postgres"
import { describe, expect, it } from "vite-plus/test"

import { upcomingServicesQuery } from "./services.query"

// Builds the SQL only; nothing connects to a database.
describe("upcomingServicesQuery", () => {
  const from = new Date("2026-12-25T22:00:00Z")
  const to = new Date("2027-12-26T22:00:00Z")
  const { sql, params } = upcomingServicesQuery(
    drizzle.mock({ casing: "snake_case" }),
    from,
    to,
  ).toSQL()

  it("takes events from the start of the window up to, not including, its end", () => {
    expect(sql).toContain('"calendar"."event"."starts_at" >= $')
    expect(sql).toContain('"calendar"."event"."starts_at" < $')
    expect(params).toEqual([from.toISOString(), to.toISOString()])
  })

  it("keeps services with no sermon series, earliest first", () => {
    expect(sql).toContain('left join "serving"."sermon_series"')
    expect(sql).toContain('order by "calendar"."event"."starts_at" asc')
  })
})
