const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

/** Birthdate stored as parts (the year is optional): "14 March 1985", or "14 March" with no year. */
export function formatBirthdate(parts: {
  birthYear: number | null
  birthMonth: number | null
  birthDay: number | null
}) {
  const { birthYear, birthMonth, birthDay } = parts
  const month = birthMonth ? MONTHS[birthMonth - 1] : undefined
  if (!month || !birthDay) return null
  return [birthDay, month, birthYear].filter(Boolean).join(" ")
}

/** A date column ("2015-06-20") as "20 June 2015". Read as written, never shifted by a time zone. */
export function formatDateOnly(value: string | null | undefined) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "")
  if (!match) return null
  const month = MONTHS[Number(match[2]) - 1]
  return month ? `${Number(match[3])} ${month} ${match[1]}` : null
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
