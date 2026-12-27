/** Rules for service templates that need no database. */

export const TEMPLATE_NAME_MAX = 80
export const TEMPLATE_TEXT_MAX = 500

/** A name as stored: trimmed, with single spaces. */
export const tidyName = (name: string) => name.trim().replace(/\s+/g, " ")

/** A title for a copy of `title` that none of the `existing` titles has, ignoring case. */
export function copyTitle(title: string, existing: string[]) {
  const taken = new Set(existing.map((name) => name.toLowerCase()))
  for (let n = 1; ; n++) {
    const suffix = n === 1 ? " (copy)" : ` (copy ${n})`
    const candidate = title.slice(0, TEMPLATE_NAME_MAX - suffix.length).trimEnd() + suffix
    if (!taken.has(candidate.toLowerCase())) return candidate
  }
}

/**
 * The leader of a team after some of its assignments are removed. `leaderId` is an assignment, so
 * a leader who holds another role in the team moves to that one.
 */
export function leaderAfterRemoval(
  leaderId: string | null,
  assignments: { id: string; personId: string }[],
  removed: string[],
) {
  const gone = new Set(removed)
  if (leaderId === null || !gone.has(leaderId)) return leaderId
  const personId = assignments.find((a) => a.id === leaderId)?.personId
  return assignments.find((a) => a.personId === personId && !gone.has(a.id))?.id ?? null
}

/** The role a new team starts with. */
export const DEFAULT_ROLE_NAME = "Default"

export const isDefaultRole = (role: { name: string }) =>
  role.name.toLowerCase() === DEFAULT_ROLE_NAME.toLowerCase()

/** Whether a team has only the default role, which is then not named when the team is shown. */
export const isOnlyDefaultRole = (roles: { name: string }[]) =>
  roles.length === 1 && isDefaultRole(roles[0])

/** A team and role in words; the default role goes unnamed. */
export const teamAndRole = (team: string, role: string) =>
  isDefaultRole({ name: role }) ? team : `${team}, ${role}`
