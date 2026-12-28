import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query"
import { BellIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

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
import { sendEach } from "#/lib/notify-each"
import { teamAndRole } from "#/lib/template-rules"
import { getNotifyPreview, sendServiceNotifications } from "./notify.fn"

const ACCOUNT = {
  has: null,
  create: "An account will be created",
  none: "No link to reply: they cannot have an account",
  taken: "No link to reply: this address belongs to another account",
}
const WHY = { new: " (new)", moved: " (new time)" }

type Preview = NonNullable<Awaited<ReturnType<typeof getNotifyPreview>>>

/**
 * A preview of who would be emailed, then Send. With several services, each is listed under its
 * `label` and gets its own emails.
 */
export function NotifyDialog({ services }: { services: { id: string; label: string }[] }) {
  const [open, setOpen] = useState(false)
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())
  const queryClient = useQueryClient()
  const previews = useQueries({
    queries: services.map(({ id }) => ({
      queryKey: ["serving", "notify", id],
      queryFn: () => getNotifyPreview({ data: { serviceId: id } }),
      enabled: open,
      staleTime: 0,
    })),
  })
  const isError = previews.some((preview) => preview.isError)
  const isLoading = previews.some((preview) => !preview.data || preview.isFetching)
  const several = services.length > 1

  const listed = services.map((service, index) => {
    const data = previews[index]?.data
    return {
      ...service,
      emails: data?.emails ?? [],
      unreachable: data?.unreachable ?? [],
    }
  })
  const key = (serviceId: string, recipientId: string) => `${serviceId} ${recipientId}`
  const batches = listed.map(({ id, label, emails }) => ({
    serviceId: id,
    label,
    recipientIds: emails
      .map((email) => email.recipientId)
      .filter((recipientId) => !skipped.has(key(id, recipientId))),
  }))
  const chosen = batches.reduce((total, batch) => total + batch.recipientIds.length, 0)
  const nobody = listed.every((s) => s.emails.length === 0 && s.unreachable.length === 0)

  const send = useMutation({
    mutationFn: () =>
      sendEach(batches, (serviceId, recipientIds) =>
        sendServiceNotifications({ data: { serviceId, recipientIds } }),
      ),
    onSuccess: ({ sent, failed, errors }) => {
      if (errors.length > 0) toast.error(errors.join(" "))
      if (failed.length > 0) {
        toast.error(`Not sent to ${failed.join(", ")}. Press Notify to try again.`)
      }
      if (sent > 0) toast.success(`${sent} sent`)
      if (errors.length === 0) setOpen(false)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["serving"] }),
  })

  function choose(id: string, on: boolean) {
    const next = new Set(skipped)
    if (on) next.delete(id)
    else next.add(id)
    setSkipped(next)
  }

  const recipient = (serviceId: string, email: Preview["emails"][number]) => {
    const id = key(serviceId, email.recipientId)
    return (
      <li key={id} className="flex items-start gap-3 py-2">
        <Checkbox
          id={`notify-${id}`}
          className="mt-0.5"
          checked={!skipped.has(id)}
          disabled={send.isPending}
          onCheckedChange={(on) => choose(id, on === true)}
        />
        <label htmlFor={`notify-${id}`} className="flex min-w-0 flex-col">
          <span className="font-medium">{email.recipientName}</span>
          <span className="text-muted-foreground">{email.to}</span>
          {email.lines.map((line) => (
            <span key={`${line.name} ${line.team} ${line.role}`}>
              {line.name}: {teamAndRole(line.team, line.role)}
              {line.why ? WHY[line.why] : ""}
            </span>
          ))}
          {ACCOUNT[email.account] && (
            <span className="text-muted-foreground italic">{ACCOUNT[email.account]}</span>
          )}
        </label>
      </li>
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (send.isPending) return
        // Everyone is ticked each time it opens.
        setSkipped(new Set())
        setOpen(next)
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <BellIcon />
          Notify
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Notify</DialogTitle>
          <DialogDescription>Emails everyone who has not yet been told.</DialogDescription>
        </DialogHeader>
        {isError ? (
          <p role="alert" className="text-sm text-destructive">
            The preview could not be loaded.
          </p>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="flex flex-col gap-4 text-sm break-words">
            {nobody && <p>There is nobody to email.</p>}
            {listed.map(
              ({ id, label, emails, unreachable }) =>
                emails.length + unreachable.length > 0 && (
                  <section key={id} className="flex flex-col gap-1">
                    {several && <h3 className="font-semibold">{label}</h3>}
                    {emails.length > 0 && (
                      <ul className="flex flex-col divide-y">
                        {emails.map((email) => recipient(id, email))}
                      </ul>
                    )}
                    {unreachable.length > 0 && (
                      <>
                        <h4 className="font-medium text-destructive">Cannot be reached</h4>
                        <ul>
                          {unreachable.map((person) => (
                            <li key={person.name}>
                              {person.name}: {person.reason}
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </section>
                ),
            )}
          </div>
        )}
        <DialogFooter>
          <Button
            disabled={send.isPending || isLoading || chosen === 0}
            onClick={() => send.mutate()}
          >
            {send.isPending ? "Sending…" : `Send ${chosen || ""}`.trim()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
