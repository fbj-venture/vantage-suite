import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { CheckIcon, EllipsisVerticalIcon, UserCheckIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu"
import { Field, FieldLabel } from "#/components/ui/field"
import { Switch } from "#/components/ui/switch"
import { Textarea } from "#/components/ui/textarea"
import { groupByService } from "#/lib/group-by-service"
import { DECLINE_REASON_MAX, type Reply } from "#/lib/reply-rules"
import { formatServiceDate } from "#/lib/service-schedule"
import { teamAndRole } from "#/lib/template-rules"
import { BlockoutList } from "./-components/blockout-list"
import { deleteMyBlockout, getMyBlockouts, saveMyBlockout } from "./-components/blockouts.fn"
import { EmptyPage } from "./-components/empty-page"
import { answerServing, getMyServing, setMyHouseholdAnswers } from "./-components/my-serving.fn"

const options = { queryKey: ["serving", "mine"], queryFn: () => getMyServing() }
const blockoutOptions = {
  queryKey: ["serving", "my-blockouts"],
  queryFn: () => getMyBlockouts(),
}

export const Route = createFileRoute("/serving/my-serving")({
  loader: ({ context }) =>
    Promise.all([context.queryClient.query(options), context.queryClient.query(blockoutOptions)]),
  component: MyServing,
})

type Role = Awaited<ReturnType<typeof getMyServing>>["roles"][number]

function MyServing() {
  const { data, isError } = useQuery(options)
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <AppBreadcrumb parent="/serving" current="My Serving" />
      <h1 className="font-display text-2xl font-bold">My Serving</h1>
      {isError ? (
        <p role="alert" className="text-sm text-destructive">
          Your serving could not be loaded.
        </p>
      ) : !data ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : !data.linked ? (
        <EmptyPage icon={UserCheckIcon} title="Your account is not linked to a person">
          Ask an administrator to link it, so your serving can be shown here.
        </EmptyPage>
      ) : data.roles.length === 0 ? (
        <EmptyPage icon={UserCheckIcon} title="Nothing yet">
          Your upcoming serving will be listed here.
        </EmptyPage>
      ) : (
        <ul className="flex flex-col gap-3">
          {groupByService(data.roles).map((roles) => (
            <ServiceRoles key={roles[0].serviceId} roles={roles} />
          ))}
        </ul>
      )}
      {data && data.householdMayAnswer !== null && <HouseholdSwitch on={data.householdMayAnswer} />}
      {data?.linked && <MyBlockouts />}
    </div>
  )
}

/** Whether the other adults in their households may accept and decline for them. */
function HouseholdSwitch({ on }: { on: boolean }) {
  const queryClient = useQueryClient()
  const { mutate, isPending, variables } = useMutation({
    mutationFn: (next: boolean) => setMyHouseholdAnswers({ data: { on: next } }),
    onSuccess: (result) => {
      if (!result.ok) toast.error(result.error)
    },
    onError: () => toast.error("That could not be saved."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: options.queryKey }),
  })
  return (
    <Field orientation="horizontal">
      <Switch
        id="household-answers"
        checked={isPending ? variables : on}
        disabled={isPending}
        onCheckedChange={(next) => mutate(next)}
      />
      <FieldLabel htmlFor="household-answers">Let adults in my household answer for me</FieldLabel>
    </Field>
  )
}

/** When they, or their children, are not available. */
function MyBlockouts() {
  const { data, isError } = useQuery(blockoutOptions)
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-semibold">Blockout dates</h2>
      {isError ? (
        <p role="alert" className="text-sm text-destructive">
          Your blockout dates could not be loaded.
        </p>
      ) : !data ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        data.people.map(({ personId, name, blockouts }) => (
          <div key={personId} className="flex flex-col gap-2">
            {data.people.length > 1 && <h3 className="text-sm font-medium">{name}</h3>}
            <BlockoutList
              name={name}
              blockouts={blockouts}
              save={(values) => saveMyBlockout({ data: { personId, ...values } })}
              remove={(id) => deleteMyBlockout({ data: { personId, id } })}
            />
          </div>
        ))
      )}
    </section>
  )
}

/** One service and what they, or those they answer for, are doing in it. */
function ServiceRoles({ roles }: { roles: Role[] }) {
  const { serviceId, startsAt, title } = roles[0]
  return (
    <li className="flex flex-col rounded-lg border bg-card p-3 break-words">
      <h2 className="flex flex-col">
        <Link
          to="/serving/services/$serviceId"
          params={{ serviceId }}
          className="font-medium text-primary"
        >
          {formatServiceDate(startsAt)}
        </Link>
        <span className="text-sm text-muted-foreground">{title}</span>
      </h2>
      <ul className="mt-2 flex flex-col divide-y border-t">
        {roles.map((role) => (
          <RoleRow key={role.assignmentId} role={role} />
        ))}
      </ul>
    </li>
  )
}

function RoleRow({ role }: { role: Role }) {
  const queryClient = useQueryClient()
  const { mutate, isPending, variables } = useMutation({
    mutationFn: (answer: { reply: Reply; reason?: string }) =>
      answerServing({ data: { assignmentId: role.assignmentId, ...answer } }),
    onSuccess: (result) => {
      if (!result.ok) toast.error(result.error)
      else setDeclining(false)
    },
    onError: () => toast.error("Your reply could not be saved."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["serving"] }),
  })
  const reply = isPending ? variables.reply : role.reply
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState("")
  const reasonId = `reason-${role.assignmentId}`

  return (
    <li className="flex flex-wrap items-center gap-3 py-2 last:pb-0">
      <span className="min-w-0 flex-1 break-words">
        {teamAndRole(role.team, role.role)}
        {/* Whose it is, if not theirs, and why it was declined: (name: reason). */}
        {(!role.mine || role.declineReason) && (
          <>
            {" ("}
            {!role.mine && role.name}
            {!role.mine && role.declineReason && ": "}
            {role.declineReason && <span className="text-destructive">{role.declineReason}</span>})
          </>
        )}
      </span>
      {role.unavailable ? (
        <span className="ml-auto flex items-center gap-1 text-sm font-medium text-destructive">
          <XIcon className="size-4" />
          Unavailable
        </span>
      ) : role.reply === "accepted" ? (
        <div className="ml-auto flex items-center gap-1">
          <span className="flex items-center gap-1 text-sm font-medium text-green-700 dark:text-green-400">
            <CheckIcon className="size-4" />
            Accepted{role.answeredBy && ` (${role.answeredBy})`}
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="More options">
                <EllipsisVerticalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => {
                  setReason("")
                  setDeclining(true)
                }}
              >
                <XIcon />
                Decline
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : (
        <div className="ml-auto flex gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => mutate({ reply: "accepted" })}
          >
            <CheckIcon />
            Accept
          </Button>
          <Button
            size="sm"
            variant={reply === "declined" ? "destructive" : "outline"}
            aria-pressed={reply === "declined"}
            disabled={isPending}
            onClick={() => mutate({ reply: "declined" })}
          >
            <XIcon />
            {reply === "declined" ? "Declined" : "Decline"}
          </Button>
          {role.reply === "declined" && role.answeredBy && (
            <span className="self-center text-sm text-destructive">({role.answeredBy})</span>
          )}
        </div>
      )}
      <Dialog open={declining} onOpenChange={(open) => !isPending && setDeclining(open)}>
        <DialogContent>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (reason.trim()) mutate({ reply: "declined", reason })
            }}
          >
            <DialogHeader>
              <DialogTitle>Decline after accepting?</DialogTitle>
              <DialogDescription>
                {teamAndRole(role.team, role.role)}, {formatServiceDate(role.startsAt)}. Your
                scheduler will see the reason.
              </DialogDescription>
            </DialogHeader>
            <Field>
              <FieldLabel htmlFor={reasonId}>Reason</FieldLabel>
              <Textarea
                id={reasonId}
                required
                maxLength={DECLINE_REASON_MAX}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </Field>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setDeclining(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={isPending || !reason.trim()}>
                {isPending ? "Declining…" : "Decline"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </li>
  )
}
