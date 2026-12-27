import { CalendarClockIcon } from "lucide-react"
import { useState, type FormEvent } from "react"

import { NumberInput } from "#/components/number-input"
import { Spinner } from "#/components/spinner"
import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog"
import { Input } from "#/components/ui/input"
import { Label } from "#/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "#/components/ui/select"
import {
  INTERVAL_MAX,
  SERVICE_BATCH_MAX,
  timesError,
  type Frequency,
  type IntervalUnit,
} from "#/lib/service-dates"
import { updateTemplateSchedule } from "./templates.fn"
import { useServingChange } from "./use-serving-change"

type Schedule = {
  frequency: Frequency
  repeatEvery: number
  repeatUnit: IntervalUnit
  occurrences: number | null
  startTime: string | null
  endTime: string | null
}

const FREQUENCIES: [Frequency, string][] = [
  ["once", "Single event"],
  ["fixed", "A fixed number of services"],
  ["repeating", "Repeating"],
]

/** A button that opens the template's frequency and times. */
export function ScheduleDialog({
  templateId,
  schedule,
}: {
  templateId: string
  schedule: Schedule
}) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <CalendarClockIcon />
          Schedule
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Schedule</DialogTitle>
        </DialogHeader>
        {/* Mounted only while open, so it starts from what is saved each time. */}
        <ScheduleForm templateId={templateId} schedule={schedule} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function ScheduleForm({
  templateId,
  schedule,
  onSaved,
}: {
  templateId: string
  schedule: Schedule
  onSaved: () => void
}) {
  const [frequency, setFrequency] = useState(schedule.frequency)
  const [every, setEvery] = useState(String(schedule.repeatEvery))
  const [unit, setUnit] = useState(schedule.repeatUnit)
  const [occurrences, setOccurrences] = useState(String(schedule.occurrences ?? 6))
  const [startTime, setStartTime] = useState(schedule.startTime ?? "")
  const [endTime, setEndTime] = useState(schedule.endTime ?? "")
  const [error, setError] = useState<string>()
  const { run, busy } = useServingChange()

  async function submit(event: FormEvent) {
    event.preventDefault()
    const problem = timesError(startTime, endTime)
    if (problem) return setError(problem)
    setError(undefined)
    try {
      await run(
        () =>
          updateTemplateSchedule({
            data: {
              templateId,
              frequency,
              // Not used for a single event, whose hidden field may hold anything.
              repeatEvery: frequency === "once" ? 1 : Number(every),
              repeatUnit: unit,
              occurrences: frequency === "fixed" ? Number(occurrences) : null,
              startTime,
              endTime,
            },
          }),
        { success: "Schedule saved" },
      )
      onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That could not be saved.")
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="schedule-frequency">Frequency</Label>
        <Select value={frequency} onValueChange={(value) => setFrequency(value as Frequency)}>
          <SelectTrigger id="schedule-frequency" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FREQUENCIES.map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {frequency !== "once" && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="schedule-every">Every</Label>
            <NumberInput
              id="schedule-every"
              min={1}
              max={INTERVAL_MAX}
              required
              value={every}
              onChange={setEvery}
            />
          </div>
          <Select value={unit} onValueChange={(value) => setUnit(value as IntervalUnit)}>
            <SelectTrigger aria-label="Weeks or months">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">week(s)</SelectItem>
              <SelectItem value="month">month(s)</SelectItem>
            </SelectContent>
          </Select>
          {frequency === "fixed" && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="schedule-occurrences">Number of services</Label>
              <NumberInput
                id="schedule-occurrences"
                min={1}
                max={SERVICE_BATCH_MAX}
                required
                value={occurrences}
                onChange={setOccurrences}
              />
            </div>
          )}
        </div>
      )}

      <div className="flex gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="schedule-start">Start time</Label>
          <Input
            id="schedule-start"
            type="time"
            required
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="schedule-end">End time</Label>
          <Input
            id="schedule-end"
            type="time"
            required
            value={endTime}
            onChange={(event) => setEndTime(event.target.value)}
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="submit" disabled={busy}>
          {busy && <Spinner />}
          {busy ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </form>
  )
}
