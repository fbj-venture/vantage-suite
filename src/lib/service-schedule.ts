/*
 * Dates for the Serving dashboard. Services are shown in South African time (UTC+2, no daylight
 * saving) whatever the server or browser is set to, and are formatted by hand so both give the same
 * text.
 */
const OFFSET_MS = 2 * 60 * 60 * 1000

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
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

/** A date whose UTC getters read as South African time. */
const local = (date: Date) => new Date(date.getTime() + OFFSET_MS)

const pad = (n: number) => String(n).padStart(2, "0")

/** From the start of today to the end of the same day a year on. `to` is not included. */
export const upcomingWindow = (now: Date) => {
  const today = local(now)
  const midnight = (years: number, days: number) =>
    new Date(
      Date.UTC(today.getUTCFullYear() + years, today.getUTCMonth(), today.getUTCDate() + days) -
        OFFSET_MS,
    )
  return { from: midnight(0, 0), to: midnight(1, 1) }
}

/** Such as "Sunday 3 January, 09:00". */
export const formatServiceDate = (startsAt: Date) => {
  const d = local(startsAt)
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

/** Such as "3 Jan", for where there is little room. */
export const formatShortDate = (startsAt: Date) => {
  const d = local(startsAt)
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)}`
}

/** Services, already in date order, under a heading for each month. */
export const groupByMonth = <T extends { startsAt: Date }>(services: T[]) => {
  const months: { label: string; services: T[] }[] = []
  for (const service of services) {
    const d = local(service.startsAt)
    const label = `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
    const last = months.at(-1)
    if (last?.label === label) last.services.push(service)
    else months.push({ label, services: [service] })
  }
  return months
}
