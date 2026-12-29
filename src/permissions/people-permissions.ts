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

/** Whether the user may read people at all (the `viewer` action). */
export const canViewPeople = (ability: PeopleAbility) => ability.can("viewer", "People")

/**
 * Whether the user may read a person's medical notes. They are sensitive, so this is the editor
 * action (which `all` also gives), not just viewer. TODO: confirm which role should read them
 * (issue #27 left this open); this is the one place to change.
 */
export const canReadMedicalNotes = (ability: PeopleAbility) => ability.can("editor", "People")

/** Whether the user may change people, so the screen offers an Edit button. */
export const canEditPeople = (ability: PeopleAbility) => ability.can("editor", "People")

/**
 * Whether the user may delete people's data (a phone number, email or address). Editing and
 * adding need only the editor action; deleting needs `all`, which is CASL's `manage`.
 */
export const canDeletePeopleData = (ability: PeopleAbility) => ability.can("manage", "People")

/**
 * Whether the user may change a person's medical notes. Today that is the same as reading them;
 * it is its own rule so the two can be told apart later. The server uses it, not just the screen.
 */
export const canEditMedicalNotes = (ability: PeopleAbility) => canReadMedicalNotes(ability)

/**
 * Stops a server function that the user is not allowed to run. Every People server function
 * calls this with the rule for what it does, in its handler, as well as its middleware having
 * checked the same ability: the middleware decides who gets in, and this says what each function
 * needs. Hiding a button is only a courtesy; this is the protection.
 */
export function assertCan(ability: PeopleAbility, rule: (ability: PeopleAbility) => boolean) {
  if (!rule(ability)) throw new Error("Not authorised")
}

/**
 * Whether the user may add and remove a person's skills: an editor anyone's, and a viewer their
 * own (the person their account is linked to). Removing deliberately does not need `all`, unlike
 * other deletions: a skill is one label, quick to put back, and people must be able to withdraw it.
 */
export const canEditSkills = (ability: PeopleAbility, isOwnRecord: boolean) =>
  canEditPeople(ability) || (isOwnRecord && canViewPeople(ability))

/** Whether the user may change or remove a person's photo: an editor anyone's, a viewer their own. */
export const canEditPhoto = (ability: PeopleAbility, isOwnRecord: boolean) =>
  canEditPeople(ability) || (isOwnRecord && canViewPeople(ability))
