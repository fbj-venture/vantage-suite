import * as v from "valibot"

/** The colour themes the app offers. */
export const THEMES = ["light", "dark"] as const
export type Theme = (typeof THEMES)[number]

/** The "rows per page" choices every table offers, and the default when none is saved. */
export const TABLE_PAGE_SIZES = [10, 25, 50, 100] as const
export type TablePageSize = (typeof TABLE_PAGE_SIZES)[number]
export const DEFAULT_TABLE_PAGE_SIZE: TablePageSize = 10

/** How many recently selected people the People app remembers: the suggestions, the limits and the default. */
export const RECENT_PEOPLE_LIMIT_OPTIONS = [5, 7, 10, 15] as const
export const RECENT_PEOPLE_LIMIT_MIN = 1
export const RECENT_PEOPLE_LIMIT_MAX = 20
export const DEFAULT_RECENT_PEOPLE_LIMIT = 5

/** Most cards the dashboard can hold, so a stored order can never grow without limit. */
export const DASHBOARD_ORDER_MAX = 20

/**
 * What a user can set for themselves, stored as one jsonb value with the user's other settings.
 *
 * Every field is optional: a missing field means "use the default", so a new preference can be
 * added here without a database migration or touching existing rows. A field that is present but
 * invalid (an old value, a typo, a theme that no longer exists) is treated as missing, so one
 * bad value never costs the user their other preferences. Unknown keys are dropped.
 *
 * Keep this free of server and database imports: the database schema, the server functions and
 * the browser all import it.
 */
const themeField = v.picklist(THEMES)
const tablePageSizeField = v.picklist(TABLE_PAGE_SIZES)
const dashboardOrderField = v.pipe(
  v.array(v.pipe(v.string(), v.nonEmpty())),
  v.maxLength(DASHBOARD_ORDER_MAX),
)

const recentPeopleLimitField = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(RECENT_PEOPLE_LIMIT_MIN),
  v.maxValue(RECENT_PEOPLE_LIMIT_MAX),
)

export const PreferencesSchema = v.object({
  /** Light or dark. Missing means follow the operating system. */
  theme: v.fallback(v.optional(themeField), undefined),
  /** Rows per page, shared by every table. Missing means DEFAULT_TABLE_PAGE_SIZE. */
  tablePageSize: v.fallback(v.optional(tablePageSizeField), undefined),
  /** The dashboard app keys in the order the user dragged them. Missing means the default order. */
  dashboardOrder: v.fallback(v.optional(dashboardOrderField), undefined),
  /** The People dashboard card keys in the order the user dragged them. Missing means default. */
  peopleDashboardOrder: v.fallback(v.optional(dashboardOrderField), undefined),
  /** The People dashboard card keys the user has hidden. Missing means every card shows. */
  peopleHiddenCards: v.fallback(v.optional(dashboardOrderField), undefined),
  /** People app: how many recently selected people to remember. Missing means the default. */
  peopleRecentLimit: v.fallback(v.optional(recentPeopleLimitField), undefined),
})

export type UserPreferences = v.InferOutput<typeof PreferencesSchema>

/**
 * Reads preferences from whatever was stored (a database value, which is untyped at runtime).
 * Never throws: anything that is not a valid preferences object gives the defaults, `{}`.
 */
export function parsePreferences(stored: unknown): UserPreferences {
  const result = v.safeParse(PreferencesSchema, stored)
  return result.success ? result.output : {}
}

/**
 * A change to preferences, as sent to the server: only the fields being changed. A field set to
 * `null` is cleared back to its default. Unlike reading, this is strict: an invalid value is
 * rejected, not quietly dropped, so a bad request fails loudly.
 */
export const PreferencesPatchSchema = v.object({
  theme: v.optional(v.nullable(themeField)),
  dashboardOrder: v.optional(v.nullable(dashboardOrderField)),
  peopleDashboardOrder: v.optional(v.nullable(dashboardOrderField)),
  peopleHiddenCards: v.optional(v.nullable(dashboardOrderField)),
  peopleRecentLimit: v.optional(v.nullable(recentPeopleLimitField)),
  tablePageSize: v.optional(v.nullable(tablePageSizeField)),
})

export type PreferencesPatch = v.InferOutput<typeof PreferencesPatchSchema>
