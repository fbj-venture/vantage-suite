import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { CalendarPlusIcon } from "lucide-react"
import { useState, type FormEvent, type RefObject } from "react"
import { toast } from "sonner"

import { DatePicker } from "#/components/date-picker"
import { NumberInput } from "#/components/number-input"
import { Badge } from "#/components/ui/badge"
import { Spinner } from "#/components/spinner"
import { Button } from "#/components/ui/button"
import { Checkbox } from "#/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog"
import { Input } from "#/components/ui/input"
import { Label } from "#/components/ui/label"
import {
  copySchedule,
  occurrenceDates,
  sastDate,
  sastInstant,
  SERVICE_BATCH_MAX,
  serviceCount,
  timesError,
  type Frequency,
  type IntervalUnit,
} from "#/lib/service-dates"
import { formatServiceDate } from "#/lib/service-schedule"
import { createServiceCopies, createTemplateServices } from "./create-services.fn"
import type { NewService } from "#/server/create-services.query"
import type { Result } from "#/server/templates.query"
import { serviceCopyPlanOptions, servicePlanOptions } from "./templates.queries"
import { useServingChange } from "./use-serving-change"

/** How the dates offered are spaced, and when a service like these already is. */
type Plan = {
  frequency: Frequency
  occurrences: number | null
  repeatEvery: number
  repeatUnit: IntervalUnit
  taken: Date[]
}

/** A button that opens the form for making services from a template. */
export function CreateServicesDialog({ templateId, title }: { templateId: string; title: string }) {
  const [open, setOpen] = useState(false)
  // Fetched each time it opens, so the next date is current.
  const { data: plan, isError } = useQuery({
    ...servicePlanOptions(templateId),
    enabled: open,
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Create services from ${title}`}>
          <CalendarPlusIcon />
          {/* The icon alone on a phone; the button's label says what it is. */}
          <span className="hidden sm:inline">Create services</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create services: {title}</DialogTitle>
          <DialogDescription>
            Each gets the template’s teams and roles, with nobody allocated.
          </DialogDescription>
        </DialogHeader>
        {isError ? (
          <p role="alert" className="text-sm text-destructive">
            The template could not be loaded.
          </p>
        ) : !plan ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : !plan.startTime || !plan.endTime ? (
          <p className="text-sm">
            Set this template’s start and end times first, with{" "}
            <Link
              to="/serving/templates/$templateId"
              params={{ templateId }}
              className="font-medium underline"
            >
              Schedule on the template page
            </Link>
            .
          </p>
        ) : (
          <CreateForm
            plan={plan}
            initialFirst={
              plan.lastStart && plan.frequency !== "once"
                ? copySchedule(sastDate(plan.lastStart), plan, sastDate(new Date())).first
                : ""
            }
            create={(services) => createTemplateServices({ data: { templateId, services } })}
            startTime={plan.startTime}
            endTime={plan.endTime}
            onCreated={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

type Change = { on?: boolean; startTime?: string; endTime?: string }

/** The same form for copies of a service, opened from its menu. */
export function CopyServiceDialog({
  serviceId,
  title,
  open,
  onOpenChange,
  returnFocus,
}: {
  serviceId: string
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  returnFocus: RefObject<HTMLElement | null>
}) {
  const { data: plan, isError } = useQuery({
    ...serviceCopyPlanOptions(serviceId),
    enabled: open,
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          returnFocus.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>Create services from {title}</DialogTitle>
          <DialogDescription>
            Each gets this service’s notes, teams and roles, with nobody allocated and no sermon.
          </DialogDescription>
        </DialogHeader>
        {isError || plan === null ? (
          <p role="alert" className="text-sm text-destructive">
            The service could not be loaded.
          </p>
        ) : !plan ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <CreateForm
            plan={{ ...plan, frequency: "repeating", occurrences: null }}
            initialFirst={plan.first}
            initialCount="1"
            startTime={plan.startTime}
            endTime={plan.endTime}
            create={(services) => createServiceCopies({ data: { serviceId, services } })}
            onCreated={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function CreateForm({
  plan,
  initialFirst,
  initialCount = "4",
  create,
  onCreated,
  ...defaults
}: {
  plan: Plan
  initialFirst: string
  initialCount?: string
  create: (services: NewService[]) => Promise<Result>
  startTime: string
  endTime: string
  onCreated: () => void
}) {
  const [first, setFirst] = useState(initialFirst)
  const [asked, setAsked] = useState(initialCount)
  // What the user has changed, by date. Everything else follows the template.
  const [changes, setChanges] = useState<Record<string, Change>>({})
  const [error, setError] = useState<string>()
  const { run, busy } = useServingChange()

  const taken = new Set(plan.taken.map((start) => start.getTime()))
  const count = serviceCount(plan.frequency, plan.occurrences, Number(asked))
  const rows = (first ? occurrenceDates(first, plan.repeatUnit, plan.repeatEvery, count) : []).map(
    (date) => {
      const change = changes[date] ?? {}
      const startTime = change.startTime ?? defaults.startTime
      const endTime = change.endTime ?? defaults.endTime
      const clash = startTime !== "" && taken.has(sastInstant(date, startTime).getTime())
      // One already there cannot be ticked; another time makes it a different service.
      return { date, startTime, endTime, clash, on: !clash && (change.on ?? true) }
    },
  )
  const chosen = rows.filter((row) => row.on)

  const change = (date: string, to: Change) =>
    setChanges((all) => ({ ...all, [date]: { ...all[date], ...to } }))

  async function submit(event: FormEvent) {
    event.preventDefault()
    const problem = chosen.map((row) => timesError(row.startTime, row.endTime)).find(Boolean)
    if (problem) return setError(problem)
    setError(undefined)
    try {
      await run(() =>
        create(chosen.map(({ date, startTime, endTime }) => ({ date, startTime, endTime }))),
      )
      toast.success(chosen.length === 1 ? "Service created." : `${chosen.length} services created.`)
      onCreated()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The services could not be created.")
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="create-first">{count > 1 ? "First date" : "Date"}</Label>
          <DatePicker id="create-first" value={first} onChange={setFirst} />
        </div>
        {plan.frequency === "repeating" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="create-count">How many</Label>
            <NumberInput
              id="create-count"
              min={1}
              max={SERVICE_BATCH_MAX}
              required
              value={asked}
              onChange={setAsked}
            />
          </div>
        )}
      </div>

      {rows.length > 0 && (
        <ul className="flex flex-col divide-y rounded-md border">
          {rows.map((row) => {
            const day = `${formatServiceDate(sastInstant(row.date, "12:00")).split(",")[0]} ${row.date.slice(0, 4)}`
            return (
              <li key={row.date} className="flex flex-wrap items-center gap-2 p-2 text-sm">
                <label className="flex min-w-0 basis-full items-center gap-2 sm:flex-1 sm:basis-0">
                  <Checkbox
                    checked={row.on}
                    disabled={row.clash}
                    onCheckedChange={(on) => change(row.date, { on: on === true })}
                  />
                  {day}
                  {row.clash && <Badge variant="secondary">Already exists</Badge>}
                </label>
                <Input
                  type="time"
                  aria-label={`Start time on ${day}`}
                  value={row.startTime}
                  onChange={(event) => change(row.date, { startTime: event.target.value })}
                  className="min-w-0 flex-1 sm:w-28 sm:flex-none"
                />
                <Input
                  type="time"
                  aria-label={`End time on ${day}`}
                  value={row.endTime}
                  onChange={(event) => change(row.date, { endTime: event.target.value })}
                  className="min-w-0 flex-1 sm:w-28 sm:flex-none"
                />
              </li>
            )
          })}
        </ul>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="submit" disabled={busy || chosen.length === 0}>
          {busy && <Spinner />}
          {busy
            ? "Creating…"
            : chosen.length === 1
              ? "Create 1 service"
              : `Create ${chosen.length} services`}
        </Button>
      </DialogFooter>
    </form>
  )
}
