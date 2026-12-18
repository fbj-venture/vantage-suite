import { isNullOrUndefined } from "#/lib/utils"
import type { User } from "#/permissions/app-access"
import { AbilityBuilder, createMongoAbility, type MongoAbility } from "@casl/ability"

export type PeopleAction = "viewer" | "editor" | "manage"
export type PeopleSubjects = "People" | "all"
export type PeopleAbility = MongoAbility<[PeopleAction, PeopleSubjects]>

export const definePeoplePermissions = (user: User | null): PeopleAbility => {
  const { cannot, build } = new AbilityBuilder<PeopleAbility>(createMongoAbility)

  if (isNullOrUndefined(user)) {
    cannot("manage", "People").because("You do not have access tot he People app")
  } else {
    // Rules for logged-in users
  }

  return build()
}
