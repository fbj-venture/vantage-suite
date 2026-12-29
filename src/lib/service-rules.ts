/** Rules for a single service that need no database. */
import { sastDate, sastInstant } from "./service-dates"
import { isDefaultRole, isOnlyDefaultRole } from "./template-rules"

export const SERVICE_TITLE_MAX = 80
export const SERVICE_NOTES_MAX = 500
export const SERMON_TITLE_MAX = 120

/** A service is past from the day after it happens. */
export const isPastService = (startsAt: Date, now: Date) => sastDate(startsAt) < sastDate(now)

/** Whether they may change what is in a service: once it is past, only a scheduler. */
export const mayChangeService = (
  startsAt: Date,
  now: Date,
  may: { edit: boolean; schedule: boolean },
) => may.edit && (may.schedule || !isPastService(startsAt, now))

/** The items either side of the one with this id, or null. */
export function neighbours<T extends { id: string }>(items: T[], id: string) {
  const at = items.findIndex((item) => item.id === id)
  return {
    previous: at > 0 ? items[at - 1]! : null,
    next: at < 0 ? null : (items[at + 1] ?? null),
  }
}

/** Such as "09:05", on a South African clock. */
export const sastTime = (instant: Date) =>
  new Date(instant.getTime() + 2 * 60 * 60 * 1000).toISOString().slice(11, 16)

/** The South African day an instant falls on. `to` is not included. */
export function sastDay(instant: Date) {
  const from = sastInstant(sastDate(instant), "00:00")
  return { from, to: new Date(from.getTime() + 24 * 60 * 60 * 1000) }
}

type RosterTeam = {
  name: string
  roles: { name: string; people: { id: string; personId: string }[] }[]
}

/**
 * Why to think twice about one assignment: the person's other roles in this service, and other
 * services they serve in that day (`elsewhere`, titles by person). Someone who has accepted all
 * their roles here (`statuses`, by assignment) knows about them, so those are not mentioned.
 */
export function clashWarnings(
  teams: RosterTeam[],
  personId: string,
  assignmentId: string,
  elsewhere: Record<string, string[] | undefined>,
  statuses: Record<string, string | undefined> = {},
) {
  const agreed = teams
    .flatMap((team) => team.roles.flatMap((role) => role.people))
    .filter((p) => p.personId === personId)
    .every((p) => statuses[p.id] === "accepted")
  const here = teams.flatMap((team) =>
    team.roles
      .filter((role) => role.people.some((p) => p.personId === personId && p.id !== assignmentId))
      .map((role) =>
        isDefaultRole(role) && isOnlyDefaultRole(team.roles)
          ? `Also in ${team.name}`
          : `Also ${role.name} in ${team.name}`,
      ),
  )
  const there = (elsewhere[personId] ?? []).map((title) => `Also serving in ${title} that day`)
  return agreed ? there : [...here, ...there]
}

/** The people whose name has every word of the search. */
export function matchingPeople<T extends { name: string }>(people: T[], search: string) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  return people.filter((person) => {
    const name = person.name.toLowerCase()
    return words.every((word) => name.includes(word))
  })
}
