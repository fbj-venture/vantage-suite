import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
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
import { teamAndRole } from "#/lib/template-rules"
import { getNotifyPreview, sendServiceNotifications } from "./notify.fn"

const ACCOUNT = {
  has: null,
  create: "An account will be created",
  none: "No link to reply: they cannot have an account",
  taken: "No link to reply: this address belongs to another account",
}
const WHY = { new: " (new)", moved: " (new time)" }

/** A preview of who would be emailed, then Send. */
export function NotifyDialog({ serviceId }: { serviceId: string }) {
  const [open, setOpen] = useState(false)
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())
  const queryClient = useQueryClient()
  const { data, isError, isFetching } = useQuery({
    queryKey: ["serving", "notify", serviceId],
    queryFn: () => getNotifyPreview({ data: { serviceId } }),
    enabled: open,
    staleTime: 0,
  })
  const send = useMutation({
    mutationFn: (recipientIds: string[]) =>
      sendServiceNotifications({ data: { serviceId, recipientIds } }),
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      if (result.failed.length > 0) {
        toast.error(
          `Not sent to ${result.failed.map((f) => f.name).join(", ")}. Press Notify to try again.`,
        )
      }
      if (result.sent > 0) toast.success(`${result.sent} sent`)
      setOpen(false)
    },
    onError: () => toast.error("The notifications could not be sent."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["serving"] }),
  })
  const emails = data?.emails ?? []
  const chosen = emails.map((email) => email.recipientId).filter((id) => !skipped.has(id))

  function choose(id: string, on: boolean) {
    const next = new Set(skipped)
    if (on) next.delete(id)
    else next.add(id)
    setSkipped(next)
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
        ) : !data || isFetching ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="flex flex-col gap-4 text-sm break-words">
            {emails.length === 0 && <p>There is nobody to email.</p>}
            {emails.length > 0 && (
              <ul className="flex flex-col divide-y">
                {emails.map((email) => (
                  <li key={email.recipientId} className="flex items-start gap-3 py-2">
                    <Checkbox
                      id={`notify-${email.recipientId}`}
                      className="mt-0.5"
                      checked={!skipped.has(email.recipientId)}
                      disabled={send.isPending}
                      onCheckedChange={(on) => choose(email.recipientId, on === true)}
                    />
                    <label
                      htmlFor={`notify-${email.recipientId}`}
                      className="flex min-w-0 flex-col"
                    >
                      <span className="font-medium">{email.recipientName}</span>
                      <span className="text-muted-foreground">{email.to}</span>
                      {email.lines.map((line) => (
                        <span key={`${line.name} ${line.team} ${line.role}`}>
                          {line.name}: {teamAndRole(line.team, line.role)}
                          {line.why ? WHY[line.why] : ""}
                        </span>
                      ))}
                      {ACCOUNT[email.account] && (
                        <span className="text-muted-foreground italic">
                          {ACCOUNT[email.account]}
                        </span>
                      )}
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {data.unreachable.length > 0 && (
              <div className="flex flex-col gap-1">
                <h3 className="font-medium text-destructive">Cannot be reached</h3>
                <ul>
                  {data.unreachable.map((person) => (
                    <li key={person.name}>
                      {person.name}: {person.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button
            disabled={send.isPending || isFetching || chosen.length === 0}
            onClick={() => send.mutate(chosen)}
          >
            {send.isPending ? "Sending…" : `Send ${chosen.length || ""}`.trim()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
