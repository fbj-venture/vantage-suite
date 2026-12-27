import { AbilityBuilder, createMongoAbility, type MongoAbility } from "@casl/ability"

export type ServingAction = "viewer" | "scheduler" | "template-editor" | "manage"
export type ServingSubjects = "Serving" | "all"
export type ServingAbility = MongoAbility<[ServingAction, ServingSubjects]>

/**
 * What a user may do in the Serving app, from the levels stored for them (the `serving` column of
 * their permissions row). Nothing is allowed by default, so no levels (or NULL) means no access.
 * These are the basic rules; add finer ones as the app's features are built.
 *
 * - `viewer` lets them read the rotas and teams.
 * - `scheduler` lets them change who is scheduled. A level of its own: it does not include `viewer`, so a scheduler who should also read is given both.
 * - `template-editor` lets them change the templates. Also a level of its own.
 * - `all` lets them do everything (CASL's `manage`, which covers every action).
 */
export const defineServingPermissions = (
  levels: readonly unknown[] | null | undefined,
): ServingAbility => {
  const { can, build } = new AbilityBuilder<ServingAbility>(createMongoAbility)

  for (const level of levels ?? []) {
    switch (level) {
      case "viewer":
        can("viewer", "Serving")
        break
      case "scheduler":
        can("scheduler", "Serving")
        break
      case "template-editor":
        can("template-editor", "Serving")
        break
      case "all":
        can("manage", "Serving")
        break
    }
  }

  return build()
}

/** Whether the user may create and change service templates. */
export const canEditTemplates = (ability: ServingAbility) =>
  ability.can("template-editor", "Serving")

/** Whether the user may create services and allocate people to them. */
export const canSchedule = (ability: ServingAbility) => ability.can("scheduler", "Serving")

/** Whether the user may change sermon series, such as their images. Only `all` may. */
export const canManageSeries = (ability: ServingAbility) => ability.can("manage", "Serving")
