import { drizzle } from "drizzle-orm/node-postgres"
import { describe, expect, it, vi } from "vite-plus/test"

import { calendarEvent } from "#/calendar"
import { service, serviceTeamPerson } from "#/db/schema"
import { serviceStartQuery, unlessPast, type ChangeTarget } from "./past-service"
import { deleteService, updateService } from "./service-detail.query"
import type { Tx } from "./transaction"

const id = "01900000-0000-7000-8000-000000000000"
const now = new Date("2026-12-29T10:00:00+02:00")
const PAST = new Date("2026-12-27T09:00:00+02:00")
const FUTURE = new Date("2027-01-03T09:00:00+02:00")

/** A transaction whose every query finds one row, for a service starting then. */
function fakeTx(startsAt: Date | null) {
  const updated: unknown[] = []
  const query = (): unknown =>
    new Proxy(() => {}, {
      get: (_target, key) =>
        key === "then"
          ? (done: (rows: unknown[]) => unknown) =>
              done(startsAt ? [{ startsAt, eventId: "e" }] : [])
          : () => query(),
    })
  const tx = {
    select: query,
    execute: async () => {},
    update: (table: unknown) => {
      updated.push(table)
      return query()
    },
  } as unknown as Tx
  return { tx, updated }
}

describe("unlessPast", () => {
  const run = async (startsAt: Date | null, maySchedule: boolean) => {
    const change = vi.fn(async () => ({ ok: true as const }))
    const result = await unlessPast(fakeTx(startsAt).tx, { service: id }, maySchedule, change, now)
    return { result, made: change.mock.calls.length > 0 }
  }

  it("refuses an editor a change to a past service", async () => {
    expect(await run(PAST, false)).toEqual({
      result: { ok: false, error: "Only a scheduler can change a past service." },
      made: false,
    })
  })

  it("lets a scheduler change a past service", async () => {
    expect((await run(PAST, true)).made).toBe(true)
  })

  it("lets an editor change a service to come", async () => {
    expect((await run(FUTURE, false)).made).toBe(true)
  })

  it("leaves a missing part for the change itself to report", async () => {
    expect((await run(null, false)).made).toBe(true)
  })
})

describe("serviceStartQuery", () => {
  const db = drizzle.mock({ casing: "snake_case" })

  it.each<[ChangeTarget, string]>([
    [{ service: id }, '"serving"."service"."id" = $'],
    [{ team: id }, '"serving"."service_team"."id" = $'],
    [{ role: id }, '"serving"."service_team_role"."id" = $'],
    [{ assignment: id }, '"serving"."service_team_person"."id" = $'],
    [{ item: id }, '"serving"."order_item"."id" = $'],
    [{ itemSong: id }, '"serving"."order_item_song"."id" = $'],
  ])("finds the service of %o", (target, condition) => {
    const { sql, params } = serviceStartQuery(db, target).toSQL()
    expect(sql).toContain('"calendar"."event"."starts_at"')
    expect(sql).toContain(condition)
    expect(params).toEqual([id])
  })
})

describe("replies when a service's time changes", () => {
  const moveTo = async (date: string) => {
    const { tx, updated } = fakeTx(PAST)
    const input = { title: "T", date, startTime: "10:00", endTime: "11:00" }
    await updateService(
      tx,
      id,
      { ...input, notes: null, sermonTitle: null, seriesId: null },
      "Name",
      now,
    )
    return updated
  }

  it("are kept when the new time is past", async () => {
    expect(await moveTo("2026-12-20")).not.toContain(serviceTeamPerson)
  })

  it("are cleared when the new time is to come, even from a past one", async () => {
    expect(await moveTo("2027-01-10")).toContain(serviceTeamPerson)
  })
})

// Only schedulers reach this, which the server function's guard sees to.
describe("deleteService", () => {
  it("deletes a past service", async () => {
    const { tx } = fakeTx(PAST)
    const deleted: unknown[] = []
    Object.assign(tx, {
      delete: (table: unknown) => {
        deleted.push(table)
        return { where: async () => {} }
      },
    })
    expect(await deleteService(tx, id)).toEqual({ ok: true })
    expect(deleted).toEqual([service, calendarEvent])
  })
})

describe("each change to what is in a service", () => {
  const sources = import.meta.glob("../routes/serving/-components/*.fn.ts", {
    query: "?raw",
    import: "default",
    eager: true,
  }) as Record<string, string>
  const declarations = Object.values(sources).flatMap((source) => source.split(/^(?=export )/m))

  it.each(
    Object.entries({
      addServiceTeam: "service",
      updateServiceTeam: "team",
      deleteServiceTeam: "team",
      addServiceRole: "team",
      updateServiceRole: "role",
      deleteServiceRole: "role",
      addServicePerson: "role",
      removeServicePerson: "assignment",
      acceptForPerson: "assignment",
      addOrderItem: "service",
      updateOrderItem: "item",
      removeOrderItem: "item",
      reorderOrderItems: "service",
      setSongListUrl: "service",
      addItemSong: "item",
      addNewItemSong: "item",
      removeItemSong: "itemSong",
      reorderItemSongs: "item",
    }),
  )("%s applies the past-service rule to its %s", (name, kind) => {
    const declared = declarations.find((part) => part.startsWith(`export const ${name} =`))
    expect(declared).toMatch(new RegExp(`unlessPast\\(\\s*tx,\\s*\\{ ${kind}\\b`))
    expect(declared).toContain("context.maySchedule")
  })
})
