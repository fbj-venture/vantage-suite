import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { useState, type FormEvent, type ReactNode } from "react"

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
import { BLOCKOUT_REASON_MAX } from "#/lib/blockout-rules"
import { sastDate, sastInstant } from "#/lib/service-dates"
import { formatServiceDate } from "#/lib/service-schedule"
import type { Result } from "#/server/templates.query"
import { DeleteDialog } from "./template-dialogs"
import { useServingChange } from "./use-serving-change"

export type Blockout = { id: string; from: string; to: string; reason: string | null }
type Values = { id?: string; from: string; to: string; reason: string }

const shown = (day: string) => formatServiceDate(sastInstant(day, "12:00"))
const period = ({ from, to }: Blockout) =>
  from === to ? shown(from) : `${shown(from)} – ${shown(to)}`

/** One person's blockout dates, to add, change and delete. */
export function BlockoutList({
  name,
  blockouts,
  save,
  remove,
}: {
  /** Whose they are, for the labels. */
  name: string
  blockouts: Blockout[]
  save: (values: Values) => Promise<Result>
  remove: (id: string) => Promise<Result>
}) {
  const { run } = useServingChange()
  const onSave = (values: Values) => run(() => save(values), { success: "Blockout saved" })

  return (
    <div className="flex flex-col gap-2">
      {blockouts.length === 0 ? (
        <p className="text-sm text-muted-foreground">No blockout dates.</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-md border">
          {blockouts.map((blockout) => (
            <li key={blockout.id} className="flex items-center gap-2 py-1 pr-1 pl-3">
              <span className="min-w-0 flex-1 break-words">
                {period(blockout)}
                {blockout.reason && (
                  <span className="block text-sm text-muted-foreground">{blockout.reason}</span>
                )}
              </span>
              <BlockoutDialog
                title="Edit blockout"
                blockout={blockout}
                onSave={onSave}
                trigger={
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${period(blockout)} for ${name}`}
                  >
                    <PencilIcon />
                  </Button>
                }
              />
              <DeleteDialog
                title="Delete this blockout?"
                onDelete={() => run(() => remove(blockout.id), { success: "Blockout deleted" })}
                trigger={
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${period(blockout)} for ${name}`}
                  >
                    <Trash2Icon />
                  </Button>
                }
              >
                {period(blockout)}
              </DeleteDialog>
            </li>
          ))}
        </ul>
      )}
      <BlockoutDialog
        title={`New blockout for ${name}`}
        onSave={onSave}
        trigger={
          <Button variant="outline" size="sm" className="self-start">
            <PlusIcon />
            Blockout
          </Button>
        }
      />
    </div>
  )
}

function BlockoutDialog({
  title,
  trigger,
  blockout,
  onSave,
}: {
  title: string
  trigger: ReactNode
  blockout?: Blockout
  onSave: (values: Values) => Promise<unknown>
}) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {/* Mounted with the dialog, so it starts from the blockout as it is now. */}
        <BlockoutForm blockout={blockout} onSave={onSave} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function BlockoutForm({
  blockout,
  onSave,
  onSaved,
}: {
  blockout?: Blockout
  onSave: (values: Values) => Promise<unknown>
  onSaved: () => void
}) {
  const [from, setFrom] = useState(blockout?.from ?? sastDate(new Date()))
  const [to, setTo] = useState(blockout?.to ?? from)
  const [reason, setReason] = useState(blockout?.reason ?? "")
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(undefined)
    setSaving(true)
    try {
      await onSave({ id: blockout?.id, from, to, reason })
      onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That could not be saved.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="blockout-from">First date</Label>
          <DatePicker
            id="blockout-from"
            value={from}
            onChange={(value) => {
              setFrom(value)
              if (to < value) setTo(value)
            }}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="blockout-to">Last date</Label>
          <DatePicker id="blockout-to" value={to} onChange={setTo} />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="blockout-reason">Reason (optional)</Label>
        <Input
          id="blockout-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={BLOCKOUT_REASON_MAX}
          autoComplete="off"
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="submit" disabled={saving}>
          {saving && <Spinner />}
          {saving ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </form>
  )
}
