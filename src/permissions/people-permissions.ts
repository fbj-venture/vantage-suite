import { AbilityBuilder, createMongoAbility, type MongoAbility } from "@casl/ability"

export type PeopleAction = "viewer" | "editor" | "manage"
export type PeopleSubjects = "People" | "all"
export type PeopleAbility = MongoAbility<[PeopleAction, PeopleSubjects]>

/**
 * What a user may do in the People app, from the levels stored for them (the `people` column of
 * their permissions row). Nothing is allowed by default, so no levels (or NULL) means no access.
 *
 * - `viewer` lets them read people.
 * - `editor` lets them change people. It is a level of its own: it does not include `viewer`, so
 *   an editor who should also read is given both.
 * - `all` lets them do everything (CASL's `manage`, which covers every action).
 */
export const definePeoplePermissions = (
  levels: readonly unknown[] | null | undefined,
): PeopleAbility => {
  const { can, build } = new AbilityBuilder<PeopleAbility>(createMongoAbility)

  for (const level of levels ?? []) {
    switch (level) {
      case "viewer":
        can("viewer", "People")
        break
      case "editor":
        can("editor", "People")
        break
      case "all":
        can("manage", "People")
        break
    }
  }

  return build()
}
