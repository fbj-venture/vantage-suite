/*
 * Where the user was before opening a person, kept in that page's address so it can offer a way
 * back.
 */
import { parseListSearch, type ListSearch } from "./people-list"

export type CameFrom = {
  from?: "dashboard" | "list" | "admin" | "household" | "person"
  /** The people list's settings, to return to it as it was. */
  list?: ListSearch
  /** The admin user whose page it was. */
  user?: string
  /** The household or person whose page it was. */
  household?: string
  person?: string
  /** How that household or person page was itself reached. */
  via?: CameFrom
}

/** How many earlier pages are remembered, so that the address cannot keep growing. */
const DEPTH = 2

const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i

/** The people list's address settings, as the place to return to. */
export const fromList = (search: Record<string, unknown>): CameFrom => ({
  from: "list",
  list: parseListSearch(search),
})

const id = (value: unknown) => (typeof value === "string" && UUID.test(value) ? value : undefined)

export function parseCameFrom(raw: Record<string, unknown>, depth = 0): CameFrom {
  const via = () =>
    depth < DEPTH && typeof raw.via === "object" && raw.via !== null
      ? { via: parseCameFrom(raw.via as Record<string, unknown>, depth + 1) }
      : {}
  if (raw.from === "household") {
    const household = id(raw.household)
    return household ? { from: "household", household, ...via() } : {}
  }
  if (raw.from === "person") {
    const person = id(raw.person)
    return person ? { from: "person", person, ...via() } : {}
  }
  if (raw.from === "dashboard") return { from: "dashboard" }
  if (raw.from === "list") {
    const list = typeof raw.list === "object" && raw.list !== null ? raw.list : {}
    return fromList(list as Record<string, unknown>)
  }
  if (raw.from === "admin") {
    const user = typeof raw.user === "string" && UUID.test(raw.user) ? raw.user : undefined
    return user ? { from: "admin", user } : { from: "admin" }
  }
  return {}
}

/** The back link for a person's page. Without anywhere known, the People dashboard. */
export function backTo({ from, list, user, household, person, via }: CameFrom) {
  if (from === "household" && household) {
    return {
      label: "Back to the household",
      to: "/people/households/$householdId/edit",
      params: { householdId: household },
      search: via ?? {},
    } as const
  }
  if (from === "person" && person) {
    return {
      label: "Back to the person",
      to: "/people/$personId",
      params: { personId: person },
      search: via ?? {},
    } as const
  }
  if (from === "list") {
    return { label: "Back to the list", to: "/people/list", search: list ?? {} } as const
  }
  if (from === "admin") {
    return user
      ? ({
          label: "Back to the user",
          to: "/admin/users/$userId",
          params: { userId: user },
        } as const)
      : ({ label: "Back to Admin", to: "/admin" } as const)
  }
  return { label: "Back to the dashboard", to: "/people" } as const
}
