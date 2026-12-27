import { useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import {
  BookOpenIcon,
  ChevronDownIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Button } from "#/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "#/components/ui/input-group"
import { dayText, matchingSeries, servicesSummary } from "#/lib/series-rules"
import { EmptyPage } from "./-components/empty-page"
import { SeriesDialog } from "./-components/series-dialog"
import { deleteSeries, type listSeries } from "./-components/series.fn"
import { SeriesImage } from "./-components/series-image"
import { SeriesImageUpload } from "./-components/series-image-picker"
import { seriesOptions } from "./-components/series.queries"
import { DeleteDialog } from "./-components/template-dialogs"

export const Route = createFileRoute("/serving/series")({
  loader: ({ context }) => context.queryClient.query(seriesOptions),
  component: SeriesPage,
})

type Series = Awaited<ReturnType<typeof listSeries>>["series"][number]

function SeriesPage() {
  const { data, isError } = useQuery(seriesOptions)
  const [search, setSearch] = useState("")
  const found = data ? matchingSeries(data.series, search) : []

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <AppBreadcrumb parent="/serving" current="Sermon series" />
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Sermon series</h1>
        {data?.canManage && (
          <SeriesDialog
            trigger={
              <Button>
                <PlusIcon />
                New series
              </Button>
            }
          />
        )}
      </div>

      {isError ? (
        <p role="alert" className="text-sm text-destructive">
          The series could not be loaded.
        </p>
      ) : !data ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : data.series.length === 0 ? (
        <EmptyPage icon={BookOpenIcon} title="No sermon series yet">
          Series will be listed here, each with its image.
        </EmptyPage>
      ) : (
        <>
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Search series"
              placeholder="Search by title or description"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </InputGroup>
          {found.length === 0 ? (
            <p role="status" className="text-sm text-muted-foreground">
              No series match “{search.trim()}”.
            </p>
          ) : (
            <ul className="flex flex-col divide-y rounded-md border max-sm:gap-2 max-sm:divide-y-0 max-sm:rounded-none max-sm:border-0">
              {found.map((series) => (
                <SeriesRow key={series.id} series={series} canManage={data.canManage} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function SeriesRow({ series, canManage }: { series: Series; canManage: boolean }) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const servicesId = `series-${series.id}`

  async function remove() {
    const result = await deleteSeries({ data: { seriesId: series.id } })
    // Refreshed when refused too: the refusal means the list was out of date.
    await queryClient.invalidateQueries({ queryKey: ["serving"] })
    if (!result.ok) throw new Error(result.error)
    toast.success("Series deleted")
  }

  return (
    <li className="flex flex-col max-sm:rounded-lg max-sm:border max-sm:bg-card">
      {/* On a phone a card: the image, then the words, then the buttons on a line of their own. */}
      <div className="flex flex-wrap items-center gap-2 p-3 max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:gap-1 max-sm:py-1.5 sm:gap-4 sm:p-4">
        <Button
          variant="ghost"
          size="icon"
          className="max-sm:order-3 max-sm:size-7"
          aria-expanded={open}
          aria-controls={servicesId}
          aria-label={`Services in ${series.title}`}
          onClick={() => setOpen(!open)}
        >
          <ChevronDownIcon className={`transition-transform ${open ? "" : "-rotate-90"}`} />
        </Button>
        <div className="shrink-0 max-sm:order-1 max-sm:col-span-2">
          {canManage ? (
            <SeriesImageUpload
              seriesId={series.id}
              title={series.title}
              url={series.imageUrl}
              className="aspect-video w-full sm:w-32"
            />
          ) : (
            <SeriesImage url={series.imageUrl} className="aspect-video w-full sm:w-32" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col break-words max-sm:order-2 max-sm:col-span-2 max-sm:leading-tight">
          <span className="font-medium">{series.title}</span>
          {series.description && (
            <span className="text-sm text-muted-foreground">{series.description}</span>
          )}
          <span className="text-sm text-muted-foreground">
            {servicesSummary(series.services.map((service) => service.startsAt))}
          </span>
        </div>
        {canManage && (
          <div className="flex w-full justify-end gap-2 max-sm:order-4 max-sm:gap-1 max-sm:[&_button]:size-7 sm:w-auto">
            <SeriesDialog
              series={series}
              trigger={
                <Button variant="ghost" size="icon" aria-label={`Edit ${series.title}`}>
                  <PencilIcon />
                </Button>
              }
            />
            <DeleteDialog
              title={`Delete ${series.title}?`}
              onDelete={remove}
              trigger={
                <Button variant="ghost" size="icon" aria-label={`Delete ${series.title}`}>
                  <Trash2Icon />
                </Button>
              }
            >
              The series and its image are removed. This cannot be undone.
            </DeleteDialog>
          </div>
        )}
      </div>
      <div id={servicesId} hidden={!open} className="px-3 pb-3 sm:pr-4 sm:pb-4 sm:pl-17">
        {series.services.length === 0 ? (
          <p className="text-sm text-muted-foreground">No services in this series yet.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {series.services.map((service) => (
              <li key={service.id} className="flex flex-wrap gap-x-3 py-2 text-sm">
                <span className="text-muted-foreground">{dayText(service.startsAt)}</span>
                <span className="font-medium">{service.title}</span>
                {service.sermonTitle && <span>{service.sermonTitle}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  )
}
