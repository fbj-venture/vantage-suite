/** Longest search text accepted, so a stored search can never grow without limit. */
export const SEARCH_MAX_LENGTH = 100

/** Most words used from a search; extra words are ignored. */
export const SEARCH_MAX_TERMS = 5

/** Search text as typed, tidied: trimmed, runs of spaces collapsed, and cut to the maximum. */
export const normaliseSearch = (raw: string) =>
  raw.replace(/\s+/g, " ").trim().slice(0, SEARCH_MAX_LENGTH).trim()

/** The words of a search. A person matches when every word matches one of their names. */
export const searchTerms = (raw: string) =>
  normaliseSearch(raw).split(" ").filter(Boolean).slice(0, SEARCH_MAX_TERMS)

/** Escapes `\`, `%` and `_` so user text is matched literally inside a SQL LIKE pattern. */
export const escapeLike = (text: string) => text.replace(/[\\%_]/g, "\\$&")
