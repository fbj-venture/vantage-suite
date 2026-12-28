import { describe, expect, it } from "vite-plus/test"

import { byDate, defaultColumns, lineupTeams, parseColumns, servicesAroundToday } from "./lineup"

const role = (id: string, name: string) => ({ id, name })
const team = (id: string, name: string, ...roles: { id: string; name: string }[]) => ({
  id,
  name,
  roles,
})

describe("lineupTeams", () => {
  const columns = [
    [team("t1", "Band", role("r1", "Drums"), role("r2", "Keys"))],
    [team("t2", "Welcome", role("r3", "Door")), team("t3", "band", role("r4", "DRUMS"))],
  ]

  it("has one row for each team and role, matched by name ignoring capitals", () => {
    expect(lineupTeams(columns).map((t) => [t.name, t.rows.map((r) => r.name)] as const)).toEqual([
      ["Band", ["Drums", "Keys"]],
      ["Welcome", ["Door"]],
    ])
  })

  it("gives each column its own role, or null where it has none", () => {
    const [band] = lineupTeams(columns)
    expect(band.rows[0].cells.map((cell) => cell?.id ?? null)).toEqual(["r1", "r4"])
    expect(band.rows[1].cells.map((cell) => cell?.id ?? null)).toEqual(["r2", null])
  })

  it("marks a team that has only the unnamed role everywhere", () => {
    const [sound, mixed] = lineupTeams([
      [team("a", "Sound", role("r1", "Default")), team("b", "Tech", role("r2", "Default"))],
      [team("c", "Tech", role("r3", "Slides"))],
    ])
    expect(sound.unnamed).toBe(true)
    expect(mixed.unnamed).toBe(false)
  })
})

describe("columns", () => {
  const at = (id: string, day: string) => ({ id, startsAt: new Date(`${day}T07:00:00Z`) })
  const all = ["01", "02", "03", "04", "05", "06", "07"].map((d) => at(d, `2031-01-${d}`))

  it("opens on the next four, today's included", () => {
    expect(defaultColumns(all, new Date("2031-01-02T20:00:00Z"))).toEqual(["02", "03", "04", "05"])
  })

  it("is in date order", () => {
    expect([all[2], all[0], all[1]].sort(byDate).map((s) => s.id)).toEqual(["01", "02", "03"])
  })

  it("keeps up to twelve ids from the address, once each, and drops what is not one", () => {
    const id = (n: number) => `01900000-0000-7000-8000-${String(n).padStart(12, "0")}`
    expect(parseColumns([id(1), id(1), "x", 3, id(2)])).toEqual([id(1), id(2)])
    expect(parseColumns(Array.from({ length: 20 }, (_, n) => id(n)))).toHaveLength(12)
    expect(parseColumns([])).toEqual([])
    expect(parseColumns("nonsense")).toBeUndefined()
  })
})

describe("servicesAroundToday", () => {
  const at = (day: string) => ({ id: day, startsAt: new Date(`2031-01-${day}T07:00:00Z`) })
  const all = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10"].map(at)
  const ids = (list: { id: string }[]) => list.map((s) => s.id)

  it("lists the four before today and the four from today, in date order", () => {
    const { previous, next } = servicesAroundToday(all, new Date("2031-01-06T20:00:00Z"))
    expect(ids(previous)).toEqual(["02", "03", "04", "05"])
    expect(ids(next)).toEqual(["06", "07", "08", "09"])
  })

  it("lists what there is when there are fewer", () => {
    const { previous, next } = servicesAroundToday(all, new Date("2031-02-01T07:00:00Z"))
    expect(ids(previous)).toEqual(["07", "08", "09", "10"])
    expect(next).toEqual([])
  })
})
