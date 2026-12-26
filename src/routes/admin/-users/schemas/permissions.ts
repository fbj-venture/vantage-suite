import * as v from "valibot"

import {
  calendarPermissions,
  groupsPermissions,
  peoplePermissions,
  servingPermissions,
  shepherdingPermissions,
} from "#/db/schemas/permissions"

/**
 * The apps whose access an admin can grant, with the levels each offers. The levels are read
 * from the database enums, so adding one there makes it appear here and be accepted by the
 * server with no further change.
 */
export const PERMISSION_APPS = [
  { key: "people", label: "People", levels: peoplePermissions.enumValues },
  { key: "serving", label: "Serving", levels: servingPermissions.enumValues },
  { key: "groups", label: "Groups", levels: groupsPermissions.enumValues },
  { key: "shepherding", label: "Shepherding", levels: shepherdingPermissions.enumValues },
  { key: "calendar", label: "Calendar", levels: calendarPermissions.enumValues },
] as const

export type PermissionAppKey = (typeof PERMISSION_APPS)[number]["key"]

/** "template-editor" -> "Template editor". Levels are stored lower-case, with hyphens. */
export const levelLabel = (level: string) =>
  level.charAt(0).toUpperCase() + level.slice(1).replace(/-/g, " ")

/** The level that includes every other level in its app. */
export const ALL_LEVEL = "all"

/** Ticking "all" ticks every level; any change that leaves one unticked unticks "all". */
export function toggleLevel(
  all: readonly string[],
  selected: readonly string[],
  level: string,
  checked: boolean,
): string[] {
  if (level === ALL_LEVEL) return checked ? [...all] : selected.filter((item) => item !== ALL_LEVEL)
  const next = checked ? [...selected, level] : selected.filter((item) => item !== level)
  // Ticking the last unticked level completes the set, so "all" follows.
  const complete = all.every((item) => item === ALL_LEVEL || next.includes(item))
  if (complete) return [...all]
  return next.filter((item) => item !== ALL_LEVEL)
}

/** The levels ticked for each app. An empty list means no access to that app. */
export const PermissionsSchema = v.object({
  people: v.array(v.picklist(peoplePermissions.enumValues)),
  serving: v.array(v.picklist(servingPermissions.enumValues)),
  groups: v.array(v.picklist(groupsPermissions.enumValues)),
  shepherding: v.array(v.picklist(shepherdingPermissions.enumValues)),
  calendar: v.array(v.picklist(calendarPermissions.enumValues)),
})

export type PermissionsInput = v.InferInput<typeof PermissionsSchema>

export const SetPermissionsSchema = v.object({
  userId: v.pipe(v.string(), v.minLength(1)),
  ...PermissionsSchema.entries,
})
