import { calendarDay, type CalendarDay } from "./birthdays"

/**
 * Birthdate stored as parts (the year is optional), in ISO order: "1985-03-14", or "03-14" (month
 * and day) when the year is not known.
 */
export function formatBirthdate(parts: {
  birthYear: number | null
  birthMonth: number | null
  birthDay: number | null
}) {
  const { birthYear, birthMonth, birthDay } = parts
  if (!birthMonth || !birthDay) return null
  const monthAndDay = `${String(birthMonth).padStart(2, "0")}-${String(birthDay).padStart(2, "0")}`
  return birthYear ? `${String(birthYear).padStart(4, "0")}-${monthAndDay}` : monthAndDay
}

/** 1 -> "1st", 2 -> "2nd", 3 -> "3rd", 4 -> "4th", 11 -> "11th", 22 -> "22nd". */
function ordinal(day: number) {
  const lastTwo = day % 100
  if (lastTwo >= 11 && lastTwo <= 13) return `${day}th`
  return `${day}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[day % 10] ?? "th"}`
}

/**
 * The day an upcoming (or just past) birthday or anniversary falls on, as "Monday 5th January".
 * The weekday depends on the year, so the date is worked out from today and how many days away it
 * is, not from the stored month and day alone.
 */
export function formatUpcomingDate(daysAway: number, today: Date = new Date()) {
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + daysAway)
  const weekday = date.toLocaleDateString("en-GB", { weekday: "long" })
  const month = date.toLocaleDateString("en-GB", { month: "long" })
  return `${weekday} ${ordinal(date.getDate())} ${month}`
}

/** A date column ("2015-06-20") as it is written, in ISO order. Never shifted by a time zone; null when it is not a date. */
export function formatDateOnly(value: string | null | undefined) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "")
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null
}

const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`

/** Whole years from a past date to today; null when that is not a past date. */
function completedYears(from: CalendarDay, today: CalendarDay) {
  const before = today.month < from.month || (today.month === from.month && today.day < from.day)
  const years = today.year - from.year - (before ? 1 : 0)
  return years >= 0 ? years : null
}

type BirthParts = { birthYear: number | null; birthMonth: number | null; birthDay: number | null }

/**
 * A person's age in whole years today, or null when it cannot be worked out: the birth year, month
 * and day must all be known (a birth year is only ever stored with a month and day).
 */
export function ageInYears(parts: BirthParts, today: CalendarDay = calendarDay(new Date())) {
  const { birthYear, birthMonth, birthDay } = parts
  if (!birthYear || !birthMonth || !birthDay) return null
  return completedYears({ year: birthYear, month: birthMonth, day: birthDay }, today)
}

/** Whole years from a date column ("2015-06-20") to today, or null when it is missing or in the future. */
export function yearsSince(
  value: string | null | undefined,
  today: CalendarDay = calendarDay(new Date()),
) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "")
  if (!match) return null
  const from = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
  return completedYears(from, today)
}

/** The age as a short line for under a birthdate: "Age 41", "Under 1 year old"; null when it cannot be worked out. */
export function ageText(parts: BirthParts, today?: CalendarDay) {
  const age = ageInYears(parts, today)
  if (age === null) return null
  return age === 0 ? "Under 1 year old" : `Age ${age}`
}

/** How long married, as a short line for under an anniversary: "10 years married"; null when there is no past date. */
export function yearsMarriedText(value: string | null | undefined, today?: CalendarDay) {
  const years = yearsSince(value, today)
  if (years === null) return null
  return years === 0 ? "Under 1 year married" : `${plural(years, "year")} married`
}

/** The birthdate followed by the age when it is known: "1985-03-14 (age 41)". */
export function birthdateWithAge(parts: BirthParts, today?: CalendarDay) {
  const date = formatBirthdate(parts)
  const age = ageInYears(parts, today)
  if (!date || age === null) return date
  return `${date} (${age === 0 ? "under 1 year old" : `age ${age}`})`
}

/** The anniversary followed by the years married when it is known: "2015-06-20 (10 years married)". */
export function anniversaryWithYears(value: string | null | undefined, today?: CalendarDay) {
  const date = formatDateOnly(value)
  const years = yearsSince(value, today)
  if (!date || years === null) return date
  return `${date} (${years === 0 ? "under 1 year married" : `${plural(years, "year")} married`})`
}

/**
 * The short form of a name, for lists and results: "Nickname Surname", or "First Surname" when
 * there is no nickname. Either part may be missing.
 */
export function shortName(person: {
  firstName: string | null
  nickname: string | null
  lastName: string | null
}) {
  const name = [person.nickname || person.firstName, person.lastName].filter(Boolean).join(" ")
  return name || "Unnamed"
}

/**
 * The long form of a name, for headings and details: every part that is set, in the order
 * Prefix First Middle "Nickname" Surname, as in: Mr Robert James "Bob" Jones.
 */
export function fullName(person: {
  prefix: string | null
  firstName: string | null
  nickname: string | null
  middleName: string | null
  lastName: string | null
}) {
  const nickname = person.nickname ? `"${person.nickname}"` : null
  const name = [person.prefix, person.firstName, person.middleName, nickname, person.lastName]
    .filter(Boolean)
    .join(" ")
  return name || "Unnamed"
}

/** "married" -> "Married". Enum values are stored lower-case. */
export const capitalise = (value: string | null | undefined) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1) : null

/** A link that opens the default mail app with a new message to this address. */
export const mailtoHref = (address: string) => `mailto:${address.trim()}`

/** A link that asks the device to call this number: digits and a leading + only, no spaces. */
export const telHref = (number: string) => `tel:${number.replace(/[^\d+]/g, "")}`

/**
 * A link that opens a maps app with the address already in its search box. Apple devices (iPhone,
 * iPad, Mac) go to Apple Maps; everything else to Google Maps, which opens its app on Android when
 * it is installed and the website otherwise. There is no single link that picks the device's own
 * default map app everywhere, so this picks by platform.
 */
export function mapsHref(addressLines: readonly string[], apple: boolean) {
  const query = encodeURIComponent(addressLines.join(", "))
  return apple
    ? `https://maps.apple.com/?q=${query}`
    : `https://www.google.com/maps/search/?api=1&query=${query}`
}

/**
 * A link that opens a WhatsApp chat with this number (the app, or WhatsApp Web on a computer).
 * WhatsApp needs the full international number, so this is null unless the number starts with "+".
 */
export function whatsappHref(number: string) {
  const compact = number.trim().replace(/[\s().-]/g, "")
  return /^\+\d{6,15}$/.test(compact) ? `https://wa.me/${compact.slice(1)}` : null
}
