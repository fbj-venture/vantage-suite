/*
 * The dates services are created on. Dates are "YYYY-MM-DD" and times "HH:MM", both as on a South
 * African clock (UTC+2, no daylight saving).
 */
export type Frequency = "once" | "fixed" | "repeating"
export type IntervalUnit = "week" | "month"

export const SERVICE_BATCH_MAX = 52
export const INTERVAL_MAX = 12

const DAY_MS = 864e5

const parts = (date: string) => date.split("-").map(Number) as [number, number, number]
const toDate = (utc: number) => new Date(utc).toISOString().slice(0, 10)

/**
 * `count` dates from `first`, `interval` weeks or months apart. Monthly keeps the weekday's place
 * in the month, such as the first Sunday; a fifth one means the last of each month.
 */
export function occurrenceDates(
  first: string,
  unit: IntervalUnit,
  interval: number,
  count: number,
) {
  const [year, month, day] = parts(first)
  const start = Date.UTC(year, month - 1, day)
  const weekday = new Date(start).getUTCDay()
  const nth = Math.ceil(day / 7)

  return Array.from({ length: count }, (_, i) => {
    if (unit === "week") return toDate(start + i * interval * 7 * DAY_MS)
    const monthIndex = month - 1 + i * interval
    if (nth === 5) {
      const last = new Date(Date.UTC(year, monthIndex + 1, 0))
      return toDate(last.getTime() - ((last.getUTCDay() - weekday + 7) % 7) * DAY_MS)
    }
    const opening = new Date(Date.UTC(year, monthIndex, 1))
    const offset = ((weekday - opening.getUTCDay() + 7) % 7) + (nth - 1) * 7
    return toDate(opening.getTime() + offset * DAY_MS)
  })
}

/** The date one step after `last`. */
export const nextDate = (last: string, unit: IntervalUnit, interval: number) =>
  occurrenceDates(last, unit, interval, 2)[1]

/** How many services to create: from the template, or `asked` when it repeats. */
export function serviceCount(frequency: Frequency, occurrences: number | null, asked: number) {
  const wanted = frequency === "once" ? 1 : frequency === "fixed" ? (occurrences ?? 1) : asked
  return Math.min(Math.max(Math.trunc(wanted) || 1, 1), SERVICE_BATCH_MAX)
}

export const sastInstant = (date: string, time: string) => new Date(`${date}T${time}:00+02:00`)

export const sastDate = (instant: Date) => toDate(instant.getTime() + 2 * 60 * 60 * 1000)

/** What is wrong with a start and end time, or null. A service ends on the day it starts. */
export function timesError(start: string, end: string) {
  if (!start || !end) return "A start and an end time are needed."
  return end > start ? null : "The end time must be after the start time."
}

/** Such as "Every 2 weeks · 09:00–10:30". */
export function scheduleText(schedule: {
  frequency: Frequency
  repeatEvery: number
  repeatUnit: IntervalUnit
  occurrences: number | null
  startTime: string | null
  endTime: string | null
}) {
  const { frequency, repeatEvery, repeatUnit, occurrences, startTime, endTime } = schedule
  const every = repeatEvery === 1 ? `every ${repeatUnit}` : `every ${repeatEvery} ${repeatUnit}s`
  const often =
    frequency === "once"
      ? "Single event"
      : frequency === "fixed"
        ? `${occurrences} services, ${every}`
        : every.replace("e", "E")
  return `${often} · ${startTime && endTime ? `${startTime}–${endTime}` : "no times set"}`
}

/**
 * How services copied from one on `date` are spaced, and the first date offered: a step or more
 * after it, and not before `today`. Weekly, unless its template repeats at another interval.
 */
export function copySchedule(
  date: string,
  template: { frequency: Frequency; repeatEvery: number; repeatUnit: IntervalUnit } | null,
  today: string,
) {
  const repeats = template !== null && template.frequency !== "once"
  const repeatEvery = repeats ? template.repeatEvery : 1
  const repeatUnit: IntervalUnit = repeats ? template.repeatUnit : "week"
  // Counted from the original, so a monthly one keeps its place in the month.
  for (let count = 2; ; count *= 2) {
    const first = occurrenceDates(date, repeatUnit, repeatEvery, count)
      .slice(1)
      .find((next) => next >= today)
    if (first) return { repeatEvery, repeatUnit, first }
  }
}
