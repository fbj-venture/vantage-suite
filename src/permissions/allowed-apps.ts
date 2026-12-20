export type AllowedApps = {
  readonly none: boolean
  readonly admin: boolean
  readonly people: boolean
  readonly serving: boolean
  readonly groups: boolean
  readonly shepherding: boolean
  readonly calendar: boolean
}

/** The levels a user holds in each app. NULL or empty means no access to that app. */
export type AppPermissions = {
  readonly people?: readonly unknown[] | null
  readonly serving?: readonly unknown[] | null
  readonly groups?: readonly unknown[] | null
  readonly shepherding?: readonly unknown[] | null
  readonly calendar?: readonly unknown[] | null
}

/** What a signed-out visitor can open: nothing. */
export const NO_APPS: AllowedApps = {
  admin: false,
  people: false,
  serving: false,
  groups: false,
  shepherding: false,
  calendar: false,
  none: true,
}

// An app is available when its permissions array holds at least one value.
const hasAccess = (levels: readonly unknown[] | null | undefined) =>
  levels !== null && levels !== undefined && levels.length > 0

/**
 * Which apps a signed-in user can open. Admin comes from the role alone and covers only the Admin
 * section: it gives no access to any other app. Every other app is open when the user's levels
 * for it hold at least one value. `none` is true when they can open
 * nothing at all.
 */
export const allowedApps = (
  role: string | null | undefined,
  permissions: AppPermissions,
): AllowedApps => {
  const admin = role === "admin"
  const people = hasAccess(permissions.people)
  const serving = hasAccess(permissions.serving)
  const groups = hasAccess(permissions.groups)
  const shepherding = hasAccess(permissions.shepherding)
  const calendar = hasAccess(permissions.calendar)

  return {
    admin,
    people,
    serving,
    groups,
    shepherding,
    calendar,
    none: !admin && !people && !serving && !groups && !shepherding && !calendar,
  }
}
