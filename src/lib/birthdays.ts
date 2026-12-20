/** How far ahead the dashboard looks for birthdays, today included. */
export const BIRTHDAY_WINDOW_DAYS = 30

/** How many days back it also looks, so a birthday that was just missed still shows. */
export const BIRTHDAY_LOOKBACK_DAYS = 2

/** A calendar day, month 1 to 12. */
export type CalendarDay = { year: number; month: number; day: number }

type BirthParts = {
  birthYear: number | null
  birthMonth: number | null
  birthDay: number | null
}

export type UpcomingBirthday = {
  /** The month and day it falls on this time round (29 February is 28 February in a year with no leap day). */
  month: number
  day: number
  /** Whole days from today: 0 is today, negative is a birthday that has just gone by. */
  daysAway: number
  /** The age they turn (or turned), or null when the birth year is not known. */
  turns: number | null
}

const DAY_MS = 86_400_000
const utc = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day)
const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate()

/** Today's date as the server sees it, for passing to the functions here. */
export const calendarDay = (date: Date): CalendarDay => ({
  year: date.getFullYear(),
  month: date.getMonth() + 1,
  day: date.getDate(),
})

/**
 * The nearest birthday that is no more than `lookBackDays` ago (0 means today or later), so the
 * next one coming up, or one that has just gone by. Null when there is no birthday to work with
 * (no month and day). A 29 February birthday is kept on 28 February in a year with no leap
 * day. Looks into last and next year, so a window that crosses the new year works.
 */
export function upcomingBirthday(
  parts: BirthParts,
  today: CalendarDay,
  lookBackDays = 0,
): UpcomingBirthday | null {
  const { birthYear, birthMonth, birthDay } = parts
  if (!birthMonth || !birthDay) return null

  const start = utc(today.year, today.month, today.day)
  for (const year of [today.year - 1, today.year, today.year + 1]) {
    const day = Math.min(birthDay, daysInMonth(year, birthMonth))
    const daysAway = Math.round((utc(year, birthMonth, day) - start) / DAY_MS)
    if (daysAway >= -lookBackDays) {
      const turns = birthYear ? year - birthYear : null
      return { month: birthMonth, day, daysAway, turns: turns !== null && turns > 0 ? turns : null }
    }
  }
  return null
}

/**
 * The people whose birthday fell in the last `lookBackDays` days or falls within the next
 * `windowDays` (today is day 0 and both ends count), earliest first, then by name.
 */
export function birthdaysWithin<T extends BirthParts & { name: string }>(
  people: readonly T[],
  today: CalendarDay,
  windowDays: number = BIRTHDAY_WINDOW_DAYS,
  lookBackDays: number = BIRTHDAY_LOOKBACK_DAYS,
): (T & UpcomingBirthday)[] {
  const found: (T & UpcomingBirthday)[] = []
  for (const person of people) {
    const next = upcomingBirthday(person, today, lookBackDays)
    if (next && next.daysAway <= windowDays) found.push({ ...person, ...next })
  }
  return found.sort((a, b) => a.daysAway - b.daysAway || a.name.localeCompare(b.name))
}

/** "Today", "Yesterday", "Tomorrow", "2 days ago" or "in 5 days". */
export function daysAwayLabel(daysAway: number) {
  if (daysAway === 0) return "Today"
  if (daysAway === 1) return "Tomorrow"
  if (daysAway === -1) return "Yesterday"
  if (daysAway < 0) return `${-daysAway} days ago`
  return `in ${daysAway} days`
}
