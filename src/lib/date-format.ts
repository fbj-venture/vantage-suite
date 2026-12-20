/**
 * Every date the apps show is written the same way, ISO 8601: yyyy-MM-dd ("2026-12-20"), and a
 * time as HH:mm after it ("2026-12-20 14:05"). Dates and times are read in the viewer's time zone.
 * A date column (no time, like an anniversary) is shown as written, with no time zone involved
 * (see `formatDateOnly` in person-format).
 */
const pad = (value: number, length = 2) => String(value).padStart(length, "0")

/** A moment as its date in the viewer's time zone: "2026-12-20". Empty for a missing date. */
export function formatIsoDate(value: Date | null | undefined) {
  if (!value) return ""
  return `${pad(value.getFullYear(), 4)}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
}

/** A moment as date and time in the viewer's time zone: "2026-12-20 14:05". Empty for a missing date. */
export function formatIsoDateTime(value: Date | null | undefined) {
  if (!value) return ""
  return `${formatIsoDate(value)} ${pad(value.getHours())}:${pad(value.getMinutes())}`
}
