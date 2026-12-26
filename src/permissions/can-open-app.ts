import { defineCalendarPermissions } from "./calendar-permissions"
import { defineGroupsPermissions } from "./groups-permissions"
import { definePeoplePermissions } from "./people-permissions"
import { defineServingPermissions } from "./serving-permissions"
import { defineShepherdingPermissions } from "./shepherding-permissions"
import type { AppPermissions } from "./allowed-apps"

/** The apps (other than Admin, which is role-based) that have their own section and layout. */
export type SectionApp = "people" | "serving" | "groups" | "shepherding" | "calendar"

/**
 * Whether the user may open an app's section: their CASL ability for the app must allow the
 * viewer action. Levels are stored per app in the user's permissions row.
 */
export const canOpenApp = (app: SectionApp, permissions: AppPermissions) => {
  switch (app) {
    case "people":
      return definePeoplePermissions(permissions.people).can("viewer", "People")
    case "serving":
      return defineServingPermissions(permissions.serving).can("viewer", "Serving")
    case "groups":
      return defineGroupsPermissions(permissions.groups).can("viewer", "Groups")
    case "shepherding":
      return defineShepherdingPermissions(permissions.shepherding).can("viewer", "Shepherding")
    case "calendar":
      return defineCalendarPermissions(permissions.calendar).can("viewer", "Calendar")
  }
}
