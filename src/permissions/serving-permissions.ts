import { AbilityBuilder, createMongoAbility, type MongoAbility } from "@casl/ability"

export type ServingAction = "viewer" | "editor" | "scheduler" | "template-editor" | "manage"
export type ServingSubjects = "Serving" | "all"
export type ServingAbility = MongoAbility<[ServingAction, ServingSubjects]>

/**
 * What a user may do in the Serving app, from the levels stored for them (the `serving` column of
 * their permissions row). Nothing is allowed by default, so no levels (or NULL) means no access.
 * These are the basic rules; add finer ones as the app's features are built.
 *
 * - `viewer` lets them read the rotas and teams.
 * - `editor` lets them change a service's teams, people and order of service, and the songs.
 * - `scheduler` includes `editor`, and also creates, duplicates and deletes services edits their details, and manages sermon series and
 *   service item kinds. Neither
 *   includes `viewer`, so someone who should also read is given both.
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
      case "editor":
        can("editor", "Serving")
        break
      case "scheduler":
        can("editor", "Serving")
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

/** Whether the user may change what goes in a service, including who serves. */
export const canEditServices = (ability: ServingAbility) => ability.can("editor", "Serving")

/** Whether the user may create, duplicate and delete services, and edit their details. */
export const canSchedule = (ability: ServingAbility) => ability.can("scheduler", "Serving")

/** Whether the user may create, change and delete sermon series. */
export const canManageSeries = (ability: ServingAbility) => canSchedule(ability)
