import { PencilIcon, PlusIcon } from "lucide-react"
import { useState, type FormEvent } from "react"

import { DatePicker } from "#/components/date-picker"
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
import { Textarea } from "#/components/ui/textarea"
import { sastDate, timesError } from "#/lib/service-dates"
import {
  SERMON_TITLE_MAX,
  SERVICE_NOTES_MAX,
  SERVICE_TITLE_MAX,
  sastTime,
} from "#/lib/service-rules"
import { SeriesDialog } from "./series-dialog"
import { updateService, type getServiceDetail } from "./service-detail.fn"
import { useServingChange } from "./use-serving-change"

type Service = NonNullable<Awaited<ReturnType<typeof getServiceDetail>>>

const NO_SERIES = "none"

/** A button that opens the form for a service's details. */
export function ServiceEditDialog({ service }: { service: Service }) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <PencilIcon />
          Details
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit service</DialogTitle>
        </DialogHeader>
        {/* Mounted with the dialog, so it starts from the service as it is now. */}
        <EditForm service={service} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function EditForm({ service, onSaved }: { service: Service; onSaved: () => void }) {
  const [date, setDate] = useState(() => sastDate(service.startsAt))
  const [startTime, setStartTime] = useState(() => sastTime(service.startsAt))
  const [endTime, setEndTime] = useState(() => (service.endsAt ? sastTime(service.endsAt) : ""))
  const [title, setTitle] = useState(service.title)
  const [sermonTitle, setSermonTitle] = useState(service.sermonTitle ?? "")
  const [seriesId, setSeriesId] = useState(service.seriesId ?? NO_SERIES)
  const [notes, setNotes] = useState(service.notes ?? "")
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
          updateService({
            data: {
              serviceId: service.id,
              title,
              date,
              startTime,
              endTime,
              notes,
              sermonTitle,
              seriesId: seriesId === NO_SERIES ? null : seriesId,
            },
          }),
        { success: "Service saved" },
      )
      onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That could not be saved.")
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="service-title">Title</Label>
        <Input
          id="service-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={SERVICE_TITLE_MAX}
          required
          pattern=".*\S.*"
          autoComplete="off"
        />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
        <div className="col-span-2 flex flex-col gap-2">
          <Label htmlFor="service-date">Date</Label>
          <DatePicker id="service-date" value={date} onChange={setDate} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="service-start">Start</Label>
          <Input
            id="service-start"
            type="time"
            required
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
            className="w-full sm:w-28"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="service-end">End</Label>
          <Input
            id="service-end"
            type="time"
            required
            value={endTime}
            onChange={(event) => setEndTime(event.target.value)}
            className="w-full sm:w-28"
          />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="service-sermon">Sermon title (optional)</Label>
        <Input
          id="service-sermon"
          value={sermonTitle}
          onChange={(event) => setSermonTitle(event.target.value)}
          maxLength={SERMON_TITLE_MAX}
          autoComplete="off"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="service-series">Sermon series</Label>
        <div className="flex gap-2">
          <Select value={seriesId} onValueChange={setSeriesId}>
            <SelectTrigger id="service-series" className="min-w-0 flex-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_SERIES}>No series</SelectItem>
              {service.series.map((series) => (
                <SelectItem key={series.id} value={series.id}>
                  {series.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {/* The new series is chosen here; saving the service is still up to the user. */}
          <SeriesDialog
            onSaved={setSeriesId}
            trigger={
              <Button type="button" variant="outline" disabled={busy}>
                <PlusIcon />
                New
                <span className="sr-only">sermon series</span>
              </Button>
            }
          />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="service-notes">Notes (optional)</Label>
        <Textarea
          id="service-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          maxLength={SERVICE_NOTES_MAX}
        />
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
