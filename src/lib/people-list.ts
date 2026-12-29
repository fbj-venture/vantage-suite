/*
 * The people list: what is in it, and how it is searched, filtered and sorted in the browser. The
 * settings live in the page address, so only those away from their defaults are kept.
 */
import { shortName } from "./person-format"
import { formatPhoneNumber } from "./phone-format"
import { normaliseSearch, searchTerms } from "./search-text"

export type ListedPerson = {
  id: string
  firstName: string | null
  nickname: string | null
  middleName: string | null
  lastName: string | null
  isChild: boolean
  isActive: boolean
  isAttendee: boolean
  phone: string | null
  email: string | null
  photoThumbnail: string | null
  /** Household names, their main one first. */
  households: string[]
  /** The main household's id, to tell apart households of the same name. */
  householdId?: string
}

/** How names are shown, other than "Nickname Last", which is usual. */
export type NameStyle = "full" | "last-first"

export type ListSearch = {
  q?: string
  active?: "inactive" | "all"
  attendance?: "non-attendees" | "all"
  /** By first name (or nickname, whichever is shown) rather than surname. */
  sort?: "given"
  dir?: "desc"
  page?: number
}

/** The settings in an address, without defaults or anything not understood. */
export function parseListSearch(raw: Record<string, unknown>): ListSearch {
  const search: ListSearch = {}
  // The router reads a bare number as a number.
  const q = typeof raw.q === "string" || typeof raw.q === "number" ? String(raw.q) : ""
  if (normaliseSearch(q)) search.q = q
  if (raw.active === "inactive" || raw.active === "all") search.active = raw.active
  if (raw.attendance === "non-attendees" || raw.attendance === "all") {
    search.attendance = raw.attendance
  }
  if (raw.sort === "given") search.sort = "given"
  if (raw.dir === "desc") search.dir = "desc"
  if (typeof raw.page === "number" && Number.isInteger(raw.page) && raw.page > 1) {
    search.page = raw.page
  }
  return search
}

/** A phone number every way it might be typed: stored, as shown, and dialled locally. */
function phoneForms(phone: string) {
  const forms = [phone, formatPhoneNumber(phone)]
  if (phone.startsWith("+27")) {
    const local = `0${phone.slice(3)}`
    forms.push(local, formatPhoneNumber(local))
  }
  return forms
}

const haystack = (p: ListedPerson) =>
  [
    p.firstName,
    p.nickname,
    p.middleName,
    p.lastName,
    p.email,
    ...p.households,
    ...(p.phone ? phoneForms(p.phone) : []),
  ]
    .filter(Boolean)
    .map((text) => text!.toLowerCase())

/** A person's name as the list shows it: "Nickname Last" unless another style is chosen. */
export function listName(p: ListedPerson, style?: NameStyle) {
  if (style === "full") {
    // A nickname is quoted only when it differs from a first name.
    const nickname =
      p.nickname && p.firstName && p.nickname !== p.firstName ? `"${p.nickname}"` : null
    const parts = [p.firstName || p.nickname, nickname, p.lastName]
    return parts.filter(Boolean).join(" ") || "Unnamed"
  }
  if (style === "last-first") {
    return [p.lastName, p.firstName || p.nickname].filter(Boolean).join(", ") || "Unnamed"
  }
  return shortName(p)
}

/** Names in order, with a missing one after all the others. */
const compareName = (a: string, b: string) => (!a === !b ? a.localeCompare(b) : a ? -1 : 1)

/**
 * By surname, household, then given name; or by given name, then surname. The given name is whichever is shown first
 * in the chosen style.
 */
export function comparePeople(
  a: ListedPerson,
  b: ListedPerson,
  style?: NameStyle,
  by?: ListSearch["sort"],
) {
  const given = (p: ListedPerson) =>
    (style ? p.firstName || p.nickname : p.nickname || p.firstName) ?? ""
  const surnames = compareName(a.lastName ?? "", b.lastName ?? "")
  const givens = compareName(given(a), given(b))
  if (by === "given") return givens || surnames
  const households =
    compareName(a.households[0] ?? "", b.households[0] ?? "") ||
    (a.householdId ?? "").localeCompare(b.householdId ?? "")
  return surnames || households || givens
}

/** Whether the filters keep this person. Every word of a search must match something. */
export function matchesList(p: ListedPerson, search: ListSearch) {
  const { active = "active", attendance = "attendees" } = search
  if (active !== "all" && p.isActive !== (active === "active")) return false
  if (attendance !== "all" && p.isAttendee !== (attendance === "attendees")) return false
  const terms = searchTerms(search.q ?? "").map((term) => term.toLowerCase())
  if (terms.length === 0) return true
  const texts = haystack(p)
  return terms.every((term) => texts.some((text) => text.includes(term)))
}
