/* The lineup grid: several services side by side, a column each, a row for each team and role. */
import { sastDate } from "./service-dates"
import { isOnlyDefaultRole } from "./template-rules"

export const LINEUP_MAX = 12
/** How many services each menu offers, and the lineup opens with. */
const LINEUP_STEP = 4

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Role = { id: string; name: string }
type Team<R extends Role> = { id: string; name: string; roles: R[] }

/**
 * Every team and role in any column, matched by name ignoring capitals, in the order first met.
 * Each row holds that role in each column, or null where the service has none.
 */
export function lineupTeams<R extends Role, T extends Team<R>>(columns: T[][]) {
  const lower = (name: string) => name.toLowerCase()
  /** Each name once, as first written, with its key. */
  const names = (items: { name: string }[]) => {
    const seen = new Map<string, string>()
    for (const { name } of items) if (!seen.has(lower(name))) seen.set(lower(name), name)
    return [...seen]
  }

  return names(columns.flat()).map(([key, name]) => {
    const teams = columns.map((column) => column.find((team) => lower(team.name) === key) ?? null)
    const roles = teams.flatMap((team) => team?.roles ?? [])
    return {
      key,
      name,
      /** With nothing but the unnamed role, the team's name is all there is to show. */
      unnamed: teams.every((team) => !team || isOnlyDefaultRole(team.roles)),
      teams,
      rows: names(roles).map(([roleKey, roleName]) => ({
        key: roleKey,
        name: roleName,
        cells: teams.map(
          (team): R | null => team?.roles.find((role) => lower(role.name) === roleKey) ?? null,
        ),
      })),
    }
  })
}

export const byDate = (a: { startsAt: Date }, b: { startsAt: Date }) =>
  a.startsAt.getTime() - b.startsAt.getTime()

/**
 * The services the lineup's two menus offer: the few before today and the few from today, each in
 * date order. `services` are earliest first.
 */
export function servicesAroundToday<T extends { startsAt: Date }>(services: T[], now: Date) {
  const today = sastDate(now)
  const past = services.filter((service) => sastDate(service.startsAt) < today)
  return {
    previous: past.slice(-LINEUP_STEP),
    next: services.slice(past.length, past.length + LINEUP_STEP),
  }
}

/** The columns shown until others are chosen: the next few services, from today. */
export function defaultColumns(services: { id: string; startsAt: Date }[], now: Date) {
  return servicesAroundToday([...services].sort(byDate), now).next.map((service) => service.id)
}

/** The chosen columns as the page address holds them; undefined when it holds none. */
export function parseColumns(value: unknown) {
  if (!Array.isArray(value)) return undefined
  const ids = value.filter((id): id is string => typeof id === "string" && UUID.test(id))
  return [...new Set(ids)].slice(0, LINEUP_MAX)
}
