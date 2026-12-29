import { useQuery } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import {
  CalendarIcon,
  CheckIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  EllipsisVerticalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react"
import { useRef, useState } from "react"
import * as v from "valibot"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Button } from "#/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu"
import { applyRosterChanges } from "#/lib/roster-changes"
import { OrderOfService } from "../-components/order-of-service"
import { sastTime } from "#/lib/service-rules"
import { formatServiceDate } from "#/lib/service-schedule"
import { EmptyPage } from "../-components/empty-page"
import { SeriesImage } from "../-components/series-image"
import { SeriesImageUpload } from "../-components/series-image-picker"
import { addServiceTeam, deleteService } from "../-components/service-detail.fn"
import { ServiceSteps } from "../-components/service-steps"
import { ServiceEditDialog } from "../-components/service-edit-dialog"
import { ServiceTeamCard } from "../-components/service-team-card"
import { serviceOptions } from "../-components/services.queries"
import { NotifyDialog } from "../-components/notify-dialog"
import { DeleteDialog, NameDialog } from "../-components/template-dialogs"
import { tempId, usePendingRoster, useServingChange } from "../-components/use-serving-change"

const IdSchema = v.pipe(v.string(), v.uuid())

export const Route = createFileRoute("/serving/services/$serviceId")({
  // A malformed id cannot be a service, so skip it.
  loader: ({ context, params }) =>
    v.is(IdSchema, params.serviceId)
      ? context.queryClient.query(serviceOptions(params.serviceId))
      : null,
  // `edit` opens the page ready to change, for those who may; it is ignored for anyone else.
  validateSearch: (search: Record<string, unknown>): { edit?: true } =>
    search.edit === true ? { edit: true } : {},
  component: ServicePage,
})

function ServicePage() {
  const { serviceId } = Route.useParams()
  const validId = v.is(IdSchema, serviceId)
  const { data: service, isError } = useQuery({ ...serviceOptions(serviceId), enabled: validId })
  const navigate = useNavigate()
  const { run } = useServingChange()
  // The dialog chosen from the actions menu.
  const [action, setAction] = useState<"add-team" | "delete">()
  const actionsRef = useRef<HTMLButtonElement>(null)
  const [tab, setTab] = useState("teams")
  // Teams start open, a new one included.
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  // Which service is being edited. Every service opens for viewing, whoever opens it.
  // In the address, so the page can be opened ready to edit.
  const { edit } = Route.useSearch()
  const editing = edit === true && service?.canEdit === true
  const setEditing = (on: boolean) =>
    void navigate({
      to: "/serving/services/$serviceId",
      params: { serviceId },
      search: on ? { edit: true } : {},
      replace: true,
      resetScroll: false,
    })
  // As saved, with the changes still on their way laid over.
  const teams = applyRosterChanges(service?.teams ?? [], usePendingRoster(serviceId))
  const allClosed = teams.every((team) => closed.has(team.id))

  // On the first team's line; in the header where there is no such line.
  const editOnTeamLine = tab === "teams" && teams.length > 0

  function setOpen(id: string, open: boolean) {
    const next = new Set(closed)
    if (open) next.delete(id)
    else next.add(id)
    setClosed(next)
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
      <AppBreadcrumb parent="/serving" current={service?.title ?? "Service"} />

      {isError ? (
        <p role="alert" className="text-sm text-destructive">
          The service could not be loaded.
        </p>
      ) : !validId || service === null ? (
        <EmptyPage icon={CalendarIcon} title="Service not found">
          It may have been deleted.
        </EmptyPage>
      ) : !service ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <>
          <header className="flex flex-col gap-1 break-words">
            <div className="flex flex-wrap items-start gap-3">
              <h1 className="min-w-0 basis-full font-display text-xl font-bold sm:flex-1 sm:basis-0 sm:text-2xl">
                {service.title}
              </h1>
              <div className="flex flex-wrap gap-2">
                {/* Asked for, not `editing`: stepping through a read-only service keeps it. */}
                <ServiceSteps
                  previous={service.previous}
                  next={service.next}
                  edit={edit === true}
                />
                {editing ? (
                  <>
                    {!service.past && (
                      <NotifyDialog services={[{ id: serviceId, label: service.title }]} />
                    )}
                    <Button onClick={() => setEditing(false)}>
                      <CheckIcon />
                      Done
                    </Button>
                  </>
                ) : (
                  service.canEdit &&
                  !editOnTeamLine && (
                    <Button variant="outline" onClick={() => setEditing(true)}>
                      <PencilIcon />
                      Edit
                    </Button>
                  )
                )}
                {editing && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button ref={actionsRef} variant="outline" size="icon" aria-label="Actions">
                        <EllipsisVerticalIcon />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onSelect={() => {
                          setTab("teams")
                          setAction("add-team")
                        }}
                      >
                        <PlusIcon />
                        Add team
                      </DropdownMenuItem>
                      {service.canSchedule && (
                        <DropdownMenuItem
                          variant="destructive"
                          onSelect={() => setAction("delete")}
                        >
                          <Trash2Icon />
                          Delete service
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </div>
            <div className="flex items-start gap-3">
              {/* The picture belongs to the series, so there must be one to upload to. */}
              {editing && service.canSchedule && service.seriesId ? (
                <SeriesImageUpload
                  seriesId={service.seriesId}
                  title={service.seriesTitle ?? "the series"}
                  url={service.imageUrl}
                  className="aspect-video w-24 sm:w-40"
                />
              ) : (
                <SeriesImage url={service.imageUrl} className="aspect-video w-24 sm:w-40" />
              )}
              <div className="flex min-w-0 flex-1 flex-col">
                <p className="text-sm font-medium">
                  {formatServiceDate(service.startsAt)}
                  {service.endsAt && `–${sastTime(service.endsAt)}`}
                </p>
                {service.sermonTitle ? (
                  <p className="font-medium">{service.sermonTitle}</p>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No sermon title</p>
                )}
                <p
                  className={`text-sm text-muted-foreground ${service.seriesTitle ? "" : "italic"}`}
                >
                  {service.seriesTitle ?? "No sermon series"}
                </p>
              </div>
              {editing && service.canSchedule && <ServiceEditDialog service={service} />}
            </div>
            {service.notes && (
              <p className="whitespace-pre-line text-sm text-muted-foreground">{service.notes}</p>
            )}
          </header>

          <Tabs value={tab} onValueChange={setTab} className="gap-3">
            <TabsList variant="folder">
              <TabsTrigger value="teams">Teams</TabsTrigger>
              <TabsTrigger value="order">Service Items</TabsTrigger>
            </TabsList>
            <TabsContent value="teams" className="flex flex-col gap-3">
              {teams.length === 0 && (
                <EmptyPage icon={UsersIcon} title="No teams yet">
                  Teams for this service are listed here.
                </EmptyPage>
              )}
              {/* Read-only, the teams run on as one list, divided by lines. */}
              <div className={editing ? "flex flex-col gap-3" : "flex flex-col divide-y border-b"}>
                {teams.map((team, index) => (
                  <ServiceTeamCard
                    // On the first team's line, though they act on the whole list.
                    actions={
                      index === 0 && (
                        <div className="flex items-center gap-2">
                          {service.canEdit && !editing && (
                            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                              <PencilIcon />
                              Edit
                            </Button>
                          )}
                          {teams.length > 1 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setClosed(new Set(allClosed ? [] : teams.map((team) => team.id)))
                              }
                            >
                              {allClosed ? <ChevronsUpDownIcon /> : <ChevronsDownUpIcon />}
                              {/* The icon alone on a phone; the label is still read out. */}
                              <span className="sr-only sm:not-sr-only">
                                {allClosed ? "Expand all" : "Collapse all"}
                              </span>
                            </Button>
                          )}
                        </div>
                      )
                    }
                    key={team.id}
                    service={{ ...service, teams, canEdit: editing }}
                    team={team}
                    open={!closed.has(team.id)}
                    onOpenChange={(open) => setOpen(team.id, open)}
                  />
                ))}
              </div>
            </TabsContent>
            <TabsContent value="order">
              <OrderOfService key={serviceId} serviceId={serviceId} editing={editing} />
            </TabsContent>
          </Tabs>
          {editing && (
            <>
              <NameDialog
                title="New team"
                closeAtOnce
                textLabel="Description"
                open={action === "add-team"}
                onOpenChange={(open) => setAction(open ? "add-team" : undefined)}
                returnFocus={actionsRef}
                onSave={({ name, text }) =>
                  run(() => addServiceTeam({ data: { serviceId, name, description: text } }), {
                    failure: `${name} could not be added`,
                    roster: {
                      parentId: serviceId,
                      change: {
                        type: "addTeam",
                        tempId: tempId(),
                        name,
                        description: text || null,
                      },
                    },
                  })
                }
              />
              <DeleteDialog
                title={`Delete ${service.title}?`}
                open={action === "delete"}
                onOpenChange={(open) => setAction(open ? "delete" : undefined)}
                returnFocus={actionsRef}
                onDelete={() =>
                  run(
                    async () => {
                      const result = await deleteService({ data: { serviceId } })
                      // Leave before reloading, so this page does not show "not found".
                      if (result.ok) await navigate({ to: "/serving" })
                      return result
                    },
                    { success: "Service deleted" },
                  )
                }
              >
                Its roster and calendar event are deleted too. This cannot be undone.
              </DeleteDialog>
            </>
          )}
        </>
      )}
    </div>
  )
}
