/** Rules for sermon series that need no database. */
import { sastDate } from "./service-dates"

export const SERIES_TITLE_MAX = 80
export const SERIES_TEXT_MAX = 500

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

const dayParts = (instant: Date) => {
  const [year, month, day] = sastDate(instant).split("-").map(Number)
  return { year, dayMonth: `${day} ${MONTHS[month - 1]}` }
}

/** Such as "3 May 2026", on a South African clock. */
export function dayText(instant: Date) {
  const { year, dayMonth } = dayParts(instant)
  return `${dayMonth} ${year}`
}

/** How many services a series has and when, such as "8 services, 3 May – 21 Jun 2026". */
export function servicesSummary(starts: Date[]) {
  if (starts.length === 0) return "No services"
  const times = starts.map((start) => start.getTime())
  const first = new Date(Math.min(...times))
  const last = new Date(Math.max(...times))
  const count = starts.length === 1 ? "1 service" : `${starts.length} services`
  if (dayText(first) === dayText(last)) return `${count}, ${dayText(first)}`
  const from = dayParts(first)
  const sameYear = from.year === dayParts(last).year
  return `${count}, ${sameYear ? from.dayMonth : dayText(first)} – ${dayText(last)}`
}

type Listed = {
  title: string
  description: string | null
  services: { startsAt: Date }[]
}

const firstStart = (series: Listed) =>
  Math.min(...series.services.map((service) => service.startsAt.getTime()))

/** By title. Series with the same title go by their first service, any without one last. */
export const sortSeries = <T extends Listed>(series: T[]) =>
  [...series].sort(
    (a, b) =>
      a.title.localeCompare(b.title, "en", { sensitivity: "base" }) ||
      // Math.min of nothing is Infinity, and Infinity - Infinity is NaN, which counts as equal.
      firstStart(a) - firstStart(b) ||
      0,
  )

/** The series whose title or description has every word of the search. */
export function matchingSeries<T extends Listed>(series: T[], search: string) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  return series.filter((item) => {
    const text = `${item.title} ${item.description ?? ""}`.toLowerCase()
    return words.every((word) => text.includes(word))
  })
}
