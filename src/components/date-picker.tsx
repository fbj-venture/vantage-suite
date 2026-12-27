import { CalendarIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "#/components/ui/button"
import { Calendar } from "#/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "#/components/ui/popover"
import { sastDate } from "#/lib/service-dates"

// The calendar works in the browser's own dates, so a date is read and written with local parts.
const toDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number)
  return new Date(year, month - 1, day)
}
const pad = (n: number) => String(n).padStart(2, "0")
const toValue = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

const shown = new Intl.DateTimeFormat("en-ZA", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
})

/** How far ahead the calendar goes. */
const YEARS_AHEAD = 5

/**
 * A button showing a date, which opens a calendar for scheduling: only today and later can be
 * picked. The value is "YYYY-MM-DD", or "" for none; an earlier one is shown but not offered again.
 */
export function DatePicker({
  id,
  value,
  onChange,
}: {
  id: string
  value: string
  onChange: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  const selected = value ? toDate(value) : undefined
  const today = toDate(sastDate(new Date()))

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button id={id} variant="outline" className="w-52 justify-start font-normal">
          <CalendarIcon />
          {selected ? shown.format(selected) : "Pick a date"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          autoFocus
          selected={selected}
          defaultMonth={selected && selected > today ? selected : today}
          startMonth={today}
          endMonth={new Date(today.getFullYear() + YEARS_AHEAD, 11)}
          disabled={{ before: today }}
          captionLayout="dropdown"
          onSelect={(date) => {
            if (!date) return
            onChange(toValue(date))
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
