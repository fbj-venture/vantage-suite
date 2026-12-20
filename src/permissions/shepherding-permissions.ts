import { AbilityBuilder, createMongoAbility, type MongoAbility } from "@casl/ability"

export type ShepherdingAction = "viewer" | "manage"
export type ShepherdingSubjects = "Shepherding" | "all"
export type ShepherdingAbility = MongoAbility<[ShepherdingAction, ShepherdingSubjects]>

/**
 * What a user may do in the Shepherding app, from the levels stored for them (the `shepherding` column of
 * their permissions row). Nothing is allowed by default, so no levels (or NULL) means no access.
 * These are the basic rules; add finer ones as the app's features are built.
 *
 * - `viewer` lets them read pastoral care records.
 * - `all` lets them do everything (CASL's `manage`, which covers every action).
 */
export const defineShepherdingPermissions = (
  levels: readonly unknown[] | null | undefined,
): ShepherdingAbility => {
  const { can, build } = new AbilityBuilder<ShepherdingAbility>(createMongoAbility)

  for (const level of levels ?? []) {
    switch (level) {
      case "viewer":
        can("viewer", "Shepherding")
        break
      case "all":
        can("manage", "Shepherding")
        break
    }
  }

  return build()
}
