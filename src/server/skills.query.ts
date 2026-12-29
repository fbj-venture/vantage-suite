import { and, asc, count, desc, eq, inArray, like, or, sql } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { person, personSkill, skill } from "#/db/schema"
import { escapeLike } from "#/lib/search-text"
import { SKILL_SEARCH_LIMIT, SKILL_SUGGESTION_LIMIT, skillKey, tidySkill } from "#/lib/skill-text"
import type { Tx } from "./transaction"

/** A person's skills, in alphabetical order. */
export const personSkillsQuery = <T extends Record<string, unknown>>(
  db: NodePgDatabase<T>,
  personId: string,
) =>
  db
    .select({ id: skill.id, name: skill.name })
    .from(personSkill)
    .innerJoin(skill, eq(skill.id, personSkill.skillId))
    .where(eq(personSkill.personId, personId))
    .orderBy(asc(skill.key))

/**
 * Skills like the typed text, each with how many active adults have it. Exact and starts-with
 * matches come first, then the text anywhere, then close spellings (pg_trgm). One character only
 * finds the skill that is exactly it, such as `C`.
 */
export const suggestSkillsQuery = <T extends Record<string, unknown>>(
  db: NodePgDatabase<T>,
  text: string,
) => {
  const key = skillKey(text)
  const start = `${escapeLike(key)}%`
  const anywhere = `%${escapeLike(key)}%`
  const match =
    key.length < 2
      ? eq(skill.key, key)
      : or(like(skill.key, anywhere), sql`${key} % ${skill.key}`, sql`${key} <% ${skill.key}`)

  return (
    db
      .select({ id: skill.id, name: skill.name, people: count(person.id) })
      .from(skill)
      .leftJoin(personSkill, eq(personSkill.skillId, skill.id))
      // The conditions are on the join, so a skill no active adult has is still listed, with 0.
      .leftJoin(
        person,
        and(
          eq(person.id, personSkill.personId),
          eq(person.isActive, true),
          eq(person.isChild, false),
        ),
      )
      .where(match)
      .groupBy(skill.id)
      .orderBy(
        sql`case when ${skill.key} = ${key} then 0 when ${skill.key} like ${start} then 1 when ${skill.key} like ${anywhere} then 2 else 3 end`,
        desc(sql`word_similarity(${key}, ${skill.key})`),
        desc(count(person.id)),
        asc(skill.key),
      )
      .limit(SKILL_SUGGESTION_LIMIT)
  )
}

/**
 * Adults with any of the skills, those with the most first. Children are never listed; inactive
 * people only when asked for.
 */
export const peopleWithSkillsQuery = <T extends Record<string, unknown>>(
  db: NodePgDatabase<T>,
  skillIds: string[],
  includeInactive: boolean,
) =>
  db
    .select({
      id: person.id,
      firstName: person.firstName,
      nickname: person.nickname,
      lastName: person.lastName,
      isActive: person.isActive,
      photoThumbnail: person.photoThumbnail,
      skills: sql<string[]>`array_agg(${skill.name} order by ${skill.key})`,
    })
    .from(person)
    .innerJoin(personSkill, eq(personSkill.personId, person.id))
    .innerJoin(skill, eq(skill.id, personSkill.skillId))
    .where(
      and(
        inArray(skill.id, skillIds),
        eq(person.isChild, false),
        includeInactive ? undefined : eq(person.isActive, true),
      ),
    )
    .groupBy(person.id)
    .orderBy(desc(count(skill.id)), asc(person.lastName), asc(person.firstName))
    .limit(SKILL_SEARCH_LIMIT)

/**
 * Gives a person the named skills, creating any that are new. A skill they already have is left as
 * it is. The names must already be valid (`isValidSkill`).
 */
export async function addSkillsTo(tx: Tx, personId: string, names: string[], by: string) {
  const audit = { createdBy: by, updatedBy: by }
  // Always in the same order, so two people adding the same skills cannot deadlock.
  const sorted = names
    .map((name) => ({ name: tidySkill(name), key: skillKey(name) }))
    .sort((a, b) => (a.key < b.key ? -1 : 1))

  for (const { name, key } of sorted) {
    // An existing skill keeps its spelling and audit columns. The "update" changes nothing: it
    // locks the row, so it cannot be deleted as unused before the person is linked to it.
    const [{ id }] = await tx
      .insert(skill)
      .values({ name, key, ...audit })
      .onConflictDoUpdate({ target: skill.key, set: { updatedAt: sql`${skill.updatedAt}` } })
      .returning({ id: skill.id })
    await tx
      .insert(personSkill)
      .values({ personId, skillId: id, ...audit })
      .onConflictDoNothing()
  }
}

/** Takes a skill from a person, and deletes the skill when nobody else has it. */
export async function removeSkillFrom(tx: Tx, personId: string, skillId: string) {
  // Lock the skill first, so nobody can be given it between the check and the delete.
  await tx.select({ id: skill.id }).from(skill).where(eq(skill.id, skillId)).for("update")
  await tx
    .delete(personSkill)
    .where(and(eq(personSkill.personId, personId), eq(personSkill.skillId, skillId)))
  const [holder] = await tx
    .select({ personId: personSkill.personId })
    .from(personSkill)
    .where(eq(personSkill.skillId, skillId))
    .limit(1)
  if (!holder) await tx.delete(skill).where(eq(skill.id, skillId))
}
