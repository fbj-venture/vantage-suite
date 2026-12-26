import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { userPerson } from "#/db/schema"
import { shortName } from "#/lib/person-format"
import { isValidSkill, SKILL_BATCH_LIMIT, tidySkill } from "#/lib/skill-text"
import { assertCan, canEditSkills, canViewPeople } from "#/permissions/people-permissions"
import type { PeopleAbility } from "#/permissions/people-permissions"
import { requirePeopleViewer } from "#/server/require-people-viewer"
import {
  addSkillsTo,
  peopleWithSkillsQuery,
  personSkillsQuery,
  removeSkillFrom,
  suggestSkillsQuery,
} from "#/server/skills.query"

const Id = v.pipe(v.string(), v.uuid())

/** Whether this is the person the user's own account is linked to. */
async function isOwnPerson(userId: string, personId: string) {
  const [link] = await db
    .select({ personId: userPerson.personId })
    .from(userPerson)
    .where(eq(userPerson.userId, userId))
  return link?.personId === personId
}

async function assertCanEditSkillsOf(ability: PeopleAbility, userId: string, personId: string) {
  const own = await isOwnPerson(userId, personId)
  assertCan(ability, (a) => canEditSkills(a, own))
}

/**
 * A person's skills, and what the user may do with them: `isOwn` when it is their own record, and
 * `canEdit` when they may add and remove (the server checks again on each change).
 */
export const getPersonSkills = createServerFn({ method: "GET" })
  .middleware([requirePeopleViewer])
  .validator(v.object({ personId: Id }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canViewPeople)
    const [skills, isOwn] = await Promise.all([
      personSkillsQuery(db, data.personId),
      isOwnPerson(context.person.id, data.personId),
    ])
    return { skills, isOwn, canEdit: canEditSkills(context.ability, isOwn) }
  })

export const addPersonSkills = createServerFn({ method: "POST" })
  .middleware([requirePeopleViewer])
  .validator(
    v.object({
      personId: Id,
      names: v.pipe(
        v.array(v.pipe(v.string(), v.maxLength(200), v.check(isValidSkill, "Not a valid skill"))),
        v.minLength(1),
        v.maxLength(SKILL_BATCH_LIMIT),
      ),
    }),
  )
  .handler(async ({ data, context }) => {
    await assertCanEditSkillsOf(context.ability, context.person.id, data.personId)
    await db.transaction((tx) => addSkillsTo(tx, data.personId, data.names, context.person.name))
  })

export const removePersonSkill = createServerFn({ method: "POST" })
  .middleware([requirePeopleViewer])
  .validator(v.object({ personId: Id, skillId: Id }))
  .handler(async ({ data, context }) => {
    await assertCanEditSkillsOf(context.ability, context.person.id, data.personId)
    await db.transaction((tx) => removeSkillFrom(tx, data.personId, data.skillId))
  })

/** Existing skills like the typed text. */
export const suggestSkills = createServerFn({ method: "GET" })
  .middleware([requirePeopleViewer])
  .validator(v.object({ text: v.pipe(v.string(), v.maxLength(200)) }))
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canViewPeople)
    if (tidySkill(data.text) === "") return []
    return suggestSkillsQuery(db, data.text)
  })

/** People with any of the skills. Only what the card shows is returned. */
export const searchBySkills = createServerFn({ method: "GET" })
  .middleware([requirePeopleViewer])
  .validator(
    v.object({
      skillIds: v.pipe(v.array(Id), v.minLength(1), v.maxLength(SKILL_BATCH_LIMIT)),
      includeInactive: v.boolean(),
    }),
  )
  .handler(async ({ data, context }) => {
    assertCan(context.ability, canViewPeople)
    const rows = await peopleWithSkillsQuery(db, data.skillIds, data.includeInactive)
    return rows.map(({ firstName, nickname, lastName, ...rest }) => ({
      ...rest,
      name: shortName({ firstName, nickname, lastName }),
    }))
  })
