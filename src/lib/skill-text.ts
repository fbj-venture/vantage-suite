/** Longest skill name, counted after tidying. */
export const SKILL_MAX_LENGTH = 40

/** Most suggestions offered while typing. */
export const SKILL_SUGGESTION_LIMIT = 8

/** Most people a skill search lists. */
export const SKILL_SEARCH_LIMIT = 50

/** Most skills added, or searched for, in one go. There is no limit on how many a person has. */
export const SKILL_BATCH_LIMIT = 20

/** Letters (accented too), numbers, spaces and a few symbols that carry meaning, as in `C#`. */
const ALLOWED = /^[\p{L}\p{M}\p{N} +#&.\-/'()]+$/u

/** A skill as typed, tidied for display: trimmed, spaces collapsed, curly apostrophes made plain. */
export const tidySkill = (raw: string) =>
  raw.normalize("NFC").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim()

/**
 * What makes two skills the same one: case, spacing, hyphens and accents are ignored, symbols are
 * not. Stored beside the display name, with a unique constraint.
 */
export const skillKey = (raw: string) =>
  tidySkill(raw)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[-\s]+/g, " ")
    .trim()

/** Whether `raw` may be saved as a skill. It needs at least one letter or number. */
export const isValidSkill = (raw: string) => {
  const name = tidySkill(raw)
  return name.length <= SKILL_MAX_LENGTH && ALLOWED.test(name) && /[\p{L}\p{N}]/u.test(name)
}

/**
 * The skills in typed or pasted text, separated by commas or new lines. Each is tidied, blanks are
 * dropped and a repeat keeps its first spelling. They are not checked: see `isValidSkill`.
 */
export const splitSkills = (text: string) => {
  const byKey = new Map<string, string>()
  for (const name of text.split(/[,\n]/).map(tidySkill)) {
    if (name && !byKey.has(skillKey(name))) byKey.set(skillKey(name), name)
  }
  return [...byKey.values()]
}
