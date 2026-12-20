import { AbilityBuilder, createMongoAbility, type MongoAbility } from "@casl/ability"

export type GroupsAction = "viewer" | "manage"
export type GroupsSubjects = "Groups" | "all"
export type GroupsAbility = MongoAbility<[GroupsAction, GroupsSubjects]>

/**
 * What a user may do in the Groups app, from the levels stored for them (the `groups` column of
 * their permissions row). Nothing is allowed by default, so no levels (or NULL) means no access.
 * These are the basic rules; add finer ones as the app's features are built.
 *
 * - `viewer` lets them read groups and their members.
 * - `all` lets them do everything (CASL's `manage`, which covers every action).
 */
export const defineGroupsPermissions = (
  levels: readonly unknown[] | null | undefined,
): GroupsAbility => {
  const { can, build } = new AbilityBuilder<GroupsAbility>(createMongoAbility)

  for (const level of levels ?? []) {
    switch (level) {
      case "viewer":
        can("viewer", "Groups")
        break
      case "all":
        can("manage", "Groups")
        break
    }
  }

  return build()
}
