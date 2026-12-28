import { queryOptions, useQueries, useQuery } from "@tanstack/react-query"
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router"
import { ChevronDownIcon, TableIcon } from "lucide-react"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Button } from "#/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu"
import { byDate, defaultColumns, LINEUP_MAX, parseColumns, servicesAroundToday } from "#/lib/lineup"
import { applyRosterChanges } from "#/lib/roster-changes"
import { formatServiceDate } from "#/lib/service-schedule"
import { getAppUser } from "#/permissions/app-access"
import { canSchedule, defineServingPermissions } from "#/permissions/serving-permissions"
import { myPermissionsQuery } from "#/server/permissions.queries"
import { EmptyPage } from "./-components/empty-page"
import { listLineupServices } from "./-components/lineup.fn"
import { LineupGrid } from "./-components/lineup-grid"
import { NotifyDialog } from "./-components/notify-dialog"
import { serviceOptions } from "./-components/services.queries"
import { usePendingRosters } from "./-components/use-serving-change"

const listOptions = queryOptions({
  queryKey: ["serving", "lineup-services"],
  queryFn: () => listLineupServices(),
})

/**
 * Several services side by side, for schedulers: `beforeLoad` turns others away. The server
 * functions check too. The columns chosen are in the address.
 */
export const Route = createFileRoute("/serving/lineup")({
  beforeLoad: async ({ context }) => {
    const user = await getAppUser(context.queryClient, "serving")
    const permissions = await context.queryClient.query(myPermissionsQuery(user.id))
    if (!canSchedule(defineServingPermissions(permissions.serving))) {
      throw redirect({ to: "/serving" })
    }
  },
  validateSearch: (search: Record<string, unknown>): { services?: string[] } => {
    const services = parseColumns(search.services)
    return services ? { services } : {}
  },
  loader: ({ context }) => context.queryClient.query(listOptions),
  component: LineupPage,
})

function LineupPage() {
  const { data: all, isError } = useQuery(listOptions)
  const chosen = Route.useSearch().services
  const navigate = useNavigate()
  const ids = chosen ?? defaultColumns(all ?? [], new Date())
  const loaded = useQueries({ queries: ids.map((id) => serviceOptions(id)) })
  const pending = usePendingRosters()

  // As saved, with the changes still on their way laid over. A deleted service drops out.
  const services = loaded
    .flatMap(({ data }) => (data ? [data] : []))
    .sort(byDate)
    .map((service) => ({
      ...service,
      teams: applyRosterChanges(service.teams, pending(service.id)),
    }))
  const loading = !all || loaded.some((query) => query.isPending)

  const show = (next: string[]) =>
    void navigate({
      to: "/serving/lineup",
      search: { services: next },
      replace: true,
      resetScroll: false,
    })

  // Past services have nobody left to tell.
  const toNotify = services
    .filter((service) => !service.past)
    .map((service) => ({
      id: service.id,
      label: `${formatServiceDate(service.startsAt)} · ${service.title}`,
    }))

  const around = servicesAroundToday(all ?? [], new Date())
  const menu = { shown: ids, onChange: show }

  return (
    <div className="flex flex-col gap-4">
      <AppBreadcrumb parent="/serving" current="Lineup" />
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Lineup</h1>
        {toNotify.length > 0 && <NotifyDialog services={toNotify} />}
      </div>
      {/* As wide as the grid, so each button sits above one of its corners. */}
      <div className="flex w-fit max-w-full min-w-80 flex-col gap-2">
        <div className="flex justify-between gap-2">
          <ServicesMenu
            label="Previous services"
            services={around.previous}
            align="start"
            {...menu}
          />
          <ServicesMenu label="Next services" services={around.next} align="end" {...menu} />
        </div>
        {isError || loaded.some((query) => query.isError) ? (
          <p role="alert" className="text-sm text-destructive">
            The lineup could not be loaded.
          </p>
        ) : loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : services.length === 0 ? (
          <EmptyPage icon={TableIcon} title="No services shown">
            Choose from Previous services or Next services to see who is serving.
          </EmptyPage>
        ) : (
          <LineupGrid
            services={services}
            onRemove={(id) => show(ids.filter((other) => other !== id))}
          />
        )}
      </div>
    </div>
  )
}

/** A few services to choose from, those on the grid ticked. */
function ServicesMenu({
  label,
  services,
  shown,
  onChange,
  align,
}: {
  label: string
  services: Awaited<ReturnType<typeof listLineupServices>>
  shown: string[]
  onChange: (next: string[]) => void
  align: "start" | "end"
}) {
  const full = shown.length >= LINEUP_MAX

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={services.length === 0}>
          {label}
          <ChevronDownIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align}>
        {services.map((service) => {
          const on = shown.includes(service.id)
          return (
            <DropdownMenuCheckboxItem
              key={service.id}
              checked={on}
              disabled={!on && full}
              onCheckedChange={() =>
                onChange(on ? shown.filter((id) => id !== service.id) : [...shown, service.id])
              }
            >
              {formatServiceDate(service.startsAt)} · {service.title}
            </DropdownMenuCheckboxItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
