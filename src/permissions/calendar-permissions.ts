import { AbilityBuilder, createMongoAbility, type MongoAbility } from "@casl/ability"

export type CalendarAction = "viewer" | "manage"
export type CalendarSubjects = "Calendar" | "all"
export type CalendarAbility = MongoAbility<[CalendarAction, CalendarSubjects]>

/**
 * What a user may do in the Calendar app, from the levels stored for them (the `calendar` column of
 * their permissions row). Nothing is allowed by default, so no levels (or NULL) means no access.
 * These are the basic rules; add finer ones as the app's features are built.
 *
 * - `viewer` lets them read events and bookings.
 * - `all` lets them do everything (CASL's `manage`, which covers every action).
 */
export const defineCalendarPermissions = (
  levels: readonly unknown[] | null | undefined,
): CalendarAbility => {
  const { can, build } = new AbilityBuilder<CalendarAbility>(createMongoAbility)

  for (const level of levels ?? []) {
    switch (level) {
      case "viewer":
        can("viewer", "Calendar")
        break
      case "all":
        can("manage", "Calendar")
        break
    }
  }

  return build()
}
