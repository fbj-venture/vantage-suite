import { Link } from "@tanstack/react-router"
import {
  ChevronDownIcon,
  ChevronRightIcon,
  EllipsisVerticalIcon,
  ExternalLinkIcon,
  PlusIcon,
  Trash2Icon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react"
import { useRef, useState, type ReactNode } from "react"

import { Button } from "#/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "#/components/ui/popover"
import { lineupTeams } from "#/lib/lineup"
import type { Shown } from "#/lib/roster-changes"
import { clashWarnings } from "#/lib/service-rules"
import { formatServiceDate } from "#/lib/service-schedule"
import { addToLineup } from "./lineup.fn"
import { RolePeople, STATUS, WARNING_COLOUR, type Service } from "./role-people"
import { SeriesImage } from "./series-image"
import { deleteService } from "./service-detail.fn"
import { DeleteDialog } from "./template-dialogs"
import { useServingChange } from "./use-serving-change"

// Lines only, no fills, so the names are what stands out.
const CELL = "border-r border-b last:border-r-0"
// The team and role names stay put while the services scroll sideways under them.
const STICKY = `sticky left-0 z-10 w-32 min-w-32 border-r border-b bg-card px-3 py-1.5 align-top sm:w-44 sm:min-w-44`
// A role the service does not have.
const HATCHED =
  "bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--border)_6px_7px)] text-transparent hover:text-foreground focus-visible:text-foreground"

/** A team with changes still being saved marked on it. */
type Team = Shown<Service["teams"][number]>
type Role = Team["roles"][number]
type Column = Omit<Service, "teams"> & { teams: Team[] }

/** Services side by side, each team and role a row. `services` are in the order shown. */
export function LineupGrid({
  services,
  onRemove,
}: {
  services: Column[]
  /** Takes a column off the grid; the service stays. */
  onRemove: (serviceId: string) => void
}) {
  const { run } = useServingChange()
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const teams = lineupTeams<Role, Team>(services.map((service) => service.teams))

  function toggle(key: string) {
    const next = new Set(closed)
    if (!next.delete(key)) next.add(key)
    setClosed(next)
  }

  /** One role across the services. */
  const cells = (team: string, role: string | undefined, roleName: string, row: (Role | null)[]) =>
    services.map((service, column) => {
      const cell = row[column]
      return (
        <td key={service.id} className={`${CELL} h-px p-0 align-top`}>
          {cell ? (
            <RoleCell service={service} role={cell} roleName={roleName} />
          ) : (
            <button
              type="button"
              aria-label={`Add ${roleName} to ${service.title}, ${formatServiceDate(service.startsAt)}`}
              onClick={() =>
                void run(
                  () =>
                    addToLineup({
                      data: { serviceIds: [service.id], team, role, description: "" },
                    }),
                  { failure: `${roleName} could not be added` },
                ).catch(() => {})
              }
              className={`flex h-full min-h-8 w-full cursor-pointer items-center justify-center outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset ${HATCHED}`}
            >
              <PlusIcon className="size-4" />
            </button>
          )}
        </td>
      )
    })

  /** A line of something about each service, above the teams. */
  const fact = (label: ReactNode, of: (service: Column) => ReactNode) => (
    <tr>
      <th scope="row" className={`${STICKY} text-right font-normal text-muted-foreground`}>
        {label}
      </th>
      {services.map((service) => (
        <td key={service.id} className={`${CELL} px-3 py-1.5 align-top break-words`}>
          {of(service)}
        </td>
      ))}
    </tr>
  )

  return (
    <div className="flex flex-col gap-2">
      <div className="w-fit max-w-full overflow-x-auto rounded-md border bg-card">
        {/* The wrapper draws the last row's line. */}
        <table className="border-separate border-spacing-0 text-left text-sm [&>tbody:last-child>tr:last-child>*]:border-b-0">
          <thead>
            <tr>
              <td className={STICKY} />
              {services.map((service) => (
                <th
                  key={service.id}
                  scope="col"
                  className={`${CELL} w-48 min-w-48 py-1.5 pr-1 pl-3 align-top font-normal`}
                >
                  <ColumnHeading service={service} onRemove={() => onRemove(service.id)} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {services.some((service) => service.imageUrl) &&
              fact(<span className="sr-only">Series picture</span>, (service) =>
                service.imageUrl ? (
                  <SeriesImage url={service.imageUrl} className="aspect-video w-full" />
                ) : null,
              )}
            {fact("Series", (service) => service.seriesTitle)}
            {fact("Sermon", (service) => service.sermonTitle)}
          </tbody>
          {teams.map((team) => {
            // Only the unnamed role: one row, under the team's own name.
            if (team.unnamed) {
              const [row] = team.rows
              return (
                <tbody key={team.key}>
                  <tr>
                    <th scope="row" className={`${STICKY} font-semibold break-words`}>
                      {team.name}
                    </th>
                    {cells(team.name, row?.name, team.name, row?.cells ?? [])}
                  </tr>
                </tbody>
              )
            }
            const open = !closed.has(team.key)
            const Chevron = open ? ChevronDownIcon : ChevronRightIcon
            return (
              <tbody key={team.key}>
                <tr>
                  <th scope="rowgroup" className={`${STICKY} font-semibold`}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => toggle(team.key)}
                      className="flex w-full cursor-pointer items-center gap-1 rounded-sm text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <span className="min-w-0 flex-1 break-words">{team.name}</span>
                      <Chevron className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  </th>
                  <td colSpan={services.length} className="border-b" />
                </tr>
                {open &&
                  team.rows.map((row) => (
                    <tr key={row.key}>
                      <th
                        scope="row"
                        className={`${STICKY} text-right font-normal break-words text-muted-foreground`}
                      >
                        {row.name}
                      </th>
                      {cells(team.name, row.name, row.name, row.cells)}
                    </tr>
                  ))}
              </tbody>
            )
          })}
        </table>
      </div>
      {/* The key to the dots, which past services do not have. */}
      {services.some((service) => !service.past) && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {Object.values(STATUS).map(({ label, dot }) => (
            <span key={label} className="flex items-center gap-1.5">
              <span className={`size-2 rounded-full ${dot}`} />
              {label}
            </span>
          ))}
        </p>
      )}
    </div>
  )
}

/** Who is in one role of one service: their names, and on a press the means to change them. */
function RoleCell({ service, role, roleName }: { service: Column; role: Role; roleName: string }) {
  const [open, setOpen] = useState(false)
  const date = formatServiceDate(service.startsAt)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${roleName}, ${date}: ${role.people.map((p) => p.name).join(", ") || "no one yet"}`}
          className={`flex h-full min-h-8 w-full cursor-pointer flex-col gap-0.5 px-3 py-1.5 text-left outline-none hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset data-[state=open]:bg-accent/50 ${role.saving ? "opacity-60" : ""}`}
        >
          {role.people.map((person) => {
            // Not shown once the service is past.
            const status = service.past ? undefined : service.statuses[person.id]
            const blockedOut = person.personId in service.unavailable
            const warnings = [
              ...(blockedOut ? ["Unavailable"] : []),
              ...clashWarnings(
                service.teams,
                person.personId,
                person.id,
                service.elsewhere,
                service.statuses,
              ),
            ]
            return (
              <span
                key={person.id}
                className={`flex items-center gap-2 ${person.saving ? "opacity-60" : ""}`}
              >
                <span
                  title={status && STATUS[status].label}
                  className={`size-2 shrink-0 rounded-full ${status ? STATUS[status].dot : ""}`}
                />
                <span
                  className={`min-w-0 break-words ${status === "declined" || blockedOut ? "text-destructive" : ""}`}
                >
                  {person.name}
                  {status && <span className="sr-only">, {STATUS[status].label}</span>}
                </span>
                {warnings.length > 0 && (
                  <span title={warnings.join(". ")} className={`shrink-0 ${WARNING_COLOUR}`}>
                    <TriangleAlertIcon className="size-3.5" />
                  </span>
                )}
              </span>
            )
          })}
          {role.people.length === 0 && <span className="text-muted-foreground/60">—</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="flex max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-2rem)] flex-col gap-2 overflow-y-auto p-3"
      >
        <p className="text-sm font-semibold">
          {roleName}
          <span className="block font-normal text-muted-foreground">{date}</span>
        </p>
        <RolePeople
          service={service}
          role={role}
          roleName={roleName}
          unnamed
          writtenOut
          onWrittenOutChange={(on) => !on && setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  )
}

/** A service at the head of its column, and what can be done with it. */
function ColumnHeading({ service, onRemove }: { service: Column; onRemove: () => void }) {
  const { run } = useServingChange()
  const [deleting, setDeleting] = useState(false)
  const menu = useRef<HTMLButtonElement>(null)
  const date = formatServiceDate(service.startsAt)

  return (
    <div className="flex items-start gap-1 break-words">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{date}</p>
        <p className="text-muted-foreground">
          {service.title}
          {service.past && " (past)"}
        </p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={menu}
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={`Actions for ${service.title}, ${date}`}
          >
            <EllipsisVerticalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link to="/serving/services/$serviceId" params={{ serviceId: service.id }}>
              <ExternalLinkIcon />
              Open service
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onRemove}>
            <XIcon />
            Remove from lineup
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
            <Trash2Icon />
            Delete service
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteDialog
        title={`Delete ${service.title} on ${date}?`}
        open={deleting}
        onOpenChange={setDeleting}
        returnFocus={menu}
        onDelete={() =>
          run(
            async () => {
              const result = await deleteService({ data: { serviceId: service.id } })
              // Off the grid before reloading, so it is not looked for again.
              if (result.ok) onRemove()
              return result
            },
            { success: "Service deleted" },
          )
        }
      >
        Its roster and calendar event are deleted too. This cannot be undone.
      </DeleteDialog>
    </div>
  )
}
