import { useMutation, useQueryClient } from "@tanstack/react-query"
import { TriangleAlertIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { SavingMark, Spinner } from "#/components/spinner"
import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog"
import { Popover, PopoverContent, PopoverTrigger } from "#/components/ui/popover"
import type { RosterChange, Shown } from "#/lib/roster-changes"
import { clashWarnings } from "#/lib/service-rules"
import { isDefaultRole } from "#/lib/template-rules"
import { acceptForPerson, resendNotification } from "./notify.fn"
import { addServicePerson, removeServicePerson, type getServiceDetail } from "./service-detail.fn"
import { ServicePersonAdder } from "./service-person-adder"
import { tempId, useServingChange } from "./use-serving-change"

export type Service = NonNullable<Awaited<ReturnType<typeof getServiceDetail>>>
type Role = Shown<Service["teams"][number]>["roles"][number]

export const WARNING_COLOUR = "text-amber-700 dark:text-amber-400"

const uncapitalised = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/** A warning sign in a person's badge, which says why when hovered over or pressed. */
function WarningIcon({ name, warnings }: { name: string; warnings: string[] }) {
  const text = warnings.join(". ")

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={text}
          aria-label={`Warning for ${name}: ${text}`}
          className={`-m-1.5 rounded-sm p-1.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${WARNING_COLOUR}`}
        >
          <TriangleAlertIcon className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto max-w-72 text-sm">
        <ul className="flex flex-col gap-1">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

export const STATUS = {
  "not-notified": {
    label: "not notified",
    colour: "text-muted-foreground",
    dot: "border border-muted-foreground",
  },
  waiting: { label: "waiting", colour: WARNING_COLOUR, dot: "bg-amber-500" },
  accepted: {
    label: "accepted",
    colour: "text-green-700 dark:text-green-400",
    dot: "bg-green-600 dark:bg-green-400",
  },
  declined: { label: "declined", colour: "text-destructive", dot: "bg-destructive" },
}

/** Where someone stands with their notification; nothing for those not shown it. */
function Status({ of, by }: { of?: keyof typeof STATUS; by?: string }) {
  if (!of) return null
  return (
    <span className={`ml-1 text-xs ${STATUS[of].colour}`}>
      {by ? `${STATUS[of].label} (${by})` : STATUS[of].label}
    </span>
  )
}

type Choice = {
  label: string
  done: string
  failure: string
  action: () => Promise<{ ok: true } | { ok: false; error: string }>
}

/** Records a yes for one assignment, without an email. */
const markAccepted = (assignmentId: string, name: string): Choice => ({
  label: "Mark accepted",
  done: `${name} marked as accepted`,
  failure: "That could not be saved.",
  action: () => acceptForPerson({ data: { assignmentId } }),
})

/** A status shown as a link, which asks before it does anything. */
function StatusAction({
  status,
  title,
  description,
  choices,
}: {
  status: "not-notified" | "waiting"
  title: string
  description: string
  /** The main one last. */
  choices: Choice[]
}) {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const { mutate, isPending, variables } = useMutation({
    mutationFn: (choice: Choice) => choice.action(),
    onSuccess: (result, { done }) => {
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(done)
      setOpen(false)
    },
    onError: (_error, { failure }) => toast.error(failure),
    // Waited for, so the dialog closes on the new status.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["serving"] }),
  })
  const { label, colour } = STATUS[status]

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={`${label}: ${title}`}
          className={`ml-1 cursor-pointer rounded-sm text-xs underline underline-offset-2 outline-none hover:decoration-2 focus-visible:ring-[3px] focus-visible:ring-ring/50 ${colour}`}
        >
          {label}
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={isPending} onClick={() => setOpen(false)}>
            Cancel
          </Button>
          {choices.map((choice, index) => (
            <Button
              key={choice.label}
              variant={index < choices.length - 1 ? "outline" : "default"}
              disabled={isPending}
              onClick={() => mutate(choice)}
            >
              {isPending && variables.label === choice.label && <Spinner />}
              {choice.label}
            </Button>
          ))}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Why they took back an acceptance, after their name. */
const Reason = ({ of }: { of?: string }) =>
  of ? <span className="break-words text-destructive"> ({of})</span> : null

/**
 * Who is serving in one role of one service: a plain list to read, or, with `canEdit`, each to
 * remove and a picker to add more. Used by the service page and the lineup.
 */
export function RolePeople({
  service,
  role,
  roleName,
  unnamed,
  writtenOut,
  onWrittenOutChange,
}: {
  /** Its teams as shown, for the double-up warnings. */
  service: Service
  role: Role
  roleName: string
  /** The role's name is not shown, so the list is not set in from one. */
  unnamed: boolean
  /** Adding people, with the warnings written out underneath. */
  writtenOut: boolean
  onWrittenOutChange: (on: boolean) => void
}) {
  const { apply } = useServingChange()
  // What is shown until the save is done, for this service.
  const meanwhile = (change: RosterChange) => ({ parentId: service.id, change })
  const { canEdit } = service
  /** Where they stand, which is not shown once the service is past. */
  const statusOf = (id: string) => (service.past ? undefined : service.statuses[id])
  /** Who answered for them. A blockout declines without anyone answering. */
  const answererOf = ({ id, personId }: { id: string; personId: string }) =>
    personId in service.unavailable ? undefined : service.answeredBy[id]
  /** Why they are not serving, after their name: blocked out, or their own reason. */
  const reasonFor = ({ id, personId }: { id: string; personId: string }) => {
    if (!(personId in service.unavailable))
      return service.past ? undefined : service.declineReasons[id]
    const why = service.unavailable[personId]
    return why ? `Unavailable: ${why}` : "Unavailable"
  }
  const warned = role.people.map((person) => ({
    ...person,
    warnings: clashWarnings(
      service.teams,
      person.personId,
      person.id,
      service.elsewhere,
      service.statuses,
    ),
  }))

  return (
    <>
      <div
        className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${
          canEdit || (unnamed && isDefaultRole(role)) ? "" : "pl-4"
        }`}
      >
        {/* Read-only, names are a plain list; with editing, each can be removed. */}
        {!canEdit && warned.length > 0 && (
          <p className="text-sm break-words">
            {warned.map((person, index) => (
              <span key={person.id}>
                {person.name}
                {person.isChild && " (child)"}
                {!person.isActive && " (inactive)"}
                <Reason of={reasonFor(person)} />
                <Status of={statusOf(person.id)} by={answererOf(person)} />
                {person.warnings.length > 0 && (
                  <span className="ml-1 inline-block align-middle">
                    <WarningIcon name={person.name} warnings={person.warnings} />
                  </span>
                )}
                {index < warned.length - 1 && ", "}
              </span>
            ))}
          </p>
        )}
        {canEdit &&
          warned.map((person) => (
            <Badge
              key={person.id}
              variant="outline"
              // A reason can be long, so that badge wraps.
              className={`gap-1.5 py-1 text-sm ${person.saving ? "opacity-60" : ""} ${
                reasonFor(person) ? "max-w-full shrink flex-wrap whitespace-normal" : ""
              }`}
            >
              <span>
                {person.name}
                <Reason of={reasonFor(person)} />
              </span>
              {person.isChild && <Badge variant="secondary">Child</Badge>}
              {!person.isActive && <Badge variant="secondary">Inactive</Badge>}
              {statusOf(person.id) === "waiting" ? (
                <StatusAction
                  status="waiting"
                  title={`Send to ${person.name} again?`}
                  description="Send the notification again, with a new link."
                  choices={[
                    markAccepted(person.id, person.name),
                    {
                      label: "Send",
                      done: `Sent again for ${person.name}`,
                      failure: "The email could not be sent.",
                      action: () =>
                        resendNotification({
                          data: { serviceId: service.id, personId: person.personId },
                        }),
                    },
                  ]}
                />
              ) : statusOf(person.id) === "not-notified" ? (
                <StatusAction
                  status="not-notified"
                  title={`Mark ${person.name} as accepted?`}
                  description={`For ${roleName}. No email is sent, and Notify will not ask them about it.`}
                  choices={[markAccepted(person.id, person.name)]}
                />
              ) : (
                <Status of={statusOf(person.id)} by={answererOf(person)} />
              )}
              {!writtenOut && person.warnings.length > 0 && (
                <WarningIcon name={person.name} warnings={person.warnings} />
              )}
              {canEdit && person.saving && <SavingMark />}
              {canEdit && !person.saving && (
                <button
                  type="button"
                  aria-label={`Remove ${person.name} from ${roleName}`}
                  onClick={() =>
                    apply(() => removeServicePerson({ data: { assignmentId: person.id } }), {
                      failure: `${person.name} could not be removed`,
                      roster: meanwhile({
                        type: "removePerson",
                        assignmentId: person.id,
                      }),
                    })
                  }
                  className="-m-1.5 rounded-sm p-1.5 outline-none hover:text-destructive focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <XIcon className="size-3.5" />
                </button>
              )}
            </Badge>
          ))}
        {role.people.length === 0 && (
          <span className="text-sm text-muted-foreground">No one yet</span>
        )}
        {canEdit && (
          <ServicePersonAdder
            roleName={roleName}
            open={writtenOut}
            onOpenChange={onWrittenOutChange}
            serviceId={service.id}
            unavailable={service.unavailable}
            pool={role.pool}
            held={role.people.map((p) => p.personId)}
            disabled={role.saving}
            onPick={(person) => {
              const { personId } = person
              // Said at once; the new assignment is none of theirs yet, so all others show.
              const clashes = clashWarnings(service.teams, personId, "", service.elsewhere)
              if (clashes.length > 0) toast.warning(clashes.join(". "))
              apply(() => addServicePerson({ data: { roleId: role.id, personId } }), {
                failure: `${person.name} could not be added`,
                roster: meanwhile({
                  type: "addPerson",
                  roleId: role.id,
                  tempId: tempId(),
                  person,
                }),
              })
            }}
          />
        )}
      </div>
      {writtenOut && warned.some((person) => person.warnings.length > 0) && (
        <ul className={`flex flex-col gap-1 text-sm ${WARNING_COLOUR}`}>
          {warned.flatMap((person) =>
            person.warnings.map((warning) => (
              <li key={`${person.id} ${warning}`} className="flex items-start gap-1.5">
                <TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  {person.name}: {uncapitalised(warning)}
                </span>
              </li>
            )),
          )}
        </ul>
      )}
    </>
  )
}
