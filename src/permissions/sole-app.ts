import type { AllowedApps, AppPermissions } from "./allowed-apps"
import { canOpenApp } from "./can-open-app"

const APPS = ["admin", "people", "serving", "groups", "shepherding", "calendar"] as const

/**
 * Where to send a user who has just one app, or null to stay on the dashboard. Null too when that
 * app would turn them away (holding a level such as `scheduler` without `viewer`), since its guard
 * sends them back to the dashboard.
 */
export const soleApp = (apps: AllowedApps, permissions: AppPermissions) => {
  const [only, ...others] = APPS.filter((app) => apps[app])
  if (!only || others.length > 0) return null
  if (only !== "admin" && !canOpenApp(only, permissions)) return null
  return `/${only}` as const
}
