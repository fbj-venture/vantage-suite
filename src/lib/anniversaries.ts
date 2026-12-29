import {
  BIRTHDAY_LOOKBACK_DAYS,
  BIRTHDAY_WINDOW_DAYS,
  upcomingBirthday,
  type CalendarDay,
  type UpcomingBirthday,
} from "./birthdays"

/** An anniversary falls on the same days as a birthday, so it uses the same window. */
export const ANNIVERSARY_WINDOW_DAYS = BIRTHDAY_WINDOW_DAYS
export const ANNIVERSARY_LOOKBACK_DAYS = BIRTHDAY_LOOKBACK_DAYS

/** What the card shows about an anniversary: `turns` is the years married, as in a birthday's age. */
export type UpcomingAnniversary = UpcomingBirthday

/**
 * The nearest anniversary within `lookBackDays` ago or later (see `upcomingBirthday`, which does
 * the date work), for a date column ("2015-06-20"). Null when the value is missing, malformed,
 * or a date that has not happened yet, so a mistyped future date never shows as an anniversary.
 * `turns` is the number of years married, or null when that is not a whole year or more.
 */
export function upcomingAnniversary(
  value: string | null | undefined,
  today: CalendarDay,
  lookBackDays = 0,
): UpcomingAnniversary | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "")
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const startsLater =
    year > today.year ||
    (year === today.year && (month > today.month || (month === today.month && day > today.day)))
  if (startsLater) return null
  return upcomingBirthday(
    { birthYear: year, birthMonth: month, birthDay: day },
    today,
    lookBackDays,
  )
}

/**
 * The people whose anniversary fell in the last `lookBackDays` days or falls within the next
 * `windowDays` (today is day 0 and both ends count), earliest first, then by name.
 */
export function anniversariesWithin<T extends { name: string; anniversary: string | null }>(
  people: readonly T[],
  today: CalendarDay,
  windowDays: number = ANNIVERSARY_WINDOW_DAYS,
  lookBackDays: number = ANNIVERSARY_LOOKBACK_DAYS,
): (T & UpcomingAnniversary)[] {
  const found: (T & UpcomingAnniversary)[] = []
  for (const person of people) {
    const next = upcomingAnniversary(person.anniversary, today, lookBackDays)
    if (next && next.daysAway <= windowDays) found.push({ ...person, ...next })
  }
  return found.sort((a, b) => a.daysAway - b.daysAway || a.name.localeCompare(b.name))
}

type Spouse = {
  id: string
  householdId: string | null
  /** The household's primary contact, if it has one. */
  primaryContactId?: string | null
  /** The nickname if they have one, otherwise the first name. */
  first: string | null
  last: string | null
  anniversary: string | null
  photoThumbnail?: string | null
}

const join = (names: string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} & ${names.at(-1)}`

/**
 * One entry per anniversary rather than per person: people in the same household with the same
 * anniversary date are combined into one, named with their first names joined by an ampersand and
 * the surname once ("Ann & Bob Smith"), or with each full name when the surnames differ ("Ann
 * Smith & Bob Jones"). The entry's `id` is the household's primary contact when they are one of the group, otherwise the first member, and `ids` has everyone. People
 * with no household, and anyone without an anniversary, stay as they are.
 */
export function combineHouseholdAnniversaries(people: readonly Spouse[]) {
  const groups = new Map<string, Spouse[]>()
  for (const person of people) {
    if (!person.anniversary) continue
    const key = person.householdId
      ? `${person.householdId}|${person.anniversary.slice(0, 10)}`
      : person.id
    groups.set(key, [...(groups.get(key) ?? []), person])
  }

  return [...groups.values()].map((members) => {
    const sorted = [...members].sort((a, b) => (a.first ?? "").localeCompare(b.first ?? ""))
    const surnames = new Set(sorted.map((member) => member.last ?? ""))
    const name =
      surnames.size === 1
        ? [join(sorted.map((member) => member.first ?? "").filter(Boolean)), sorted[0]?.last]
            .filter(Boolean)
            .join(" ")
        : join(sorted.map((member) => [member.first, member.last].filter(Boolean).join(" ")))
    const opened = sorted.find((member) => member.id === member.primaryContactId) ?? sorted[0]!
    return {
      id: opened.id,
      photoThumbnail: opened.photoThumbnail ?? null,
      ids: sorted.map((member) => member.id),
      name: name || "Unnamed",
      anniversary: sorted[0]!.anniversary,
    }
  })
}
