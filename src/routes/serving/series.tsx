import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { BookOpenIcon, Trash2Icon, UploadIcon } from "lucide-react"
import { useRef } from "react"
import { toast } from "sonner"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Button } from "#/components/ui/button"
import { checkSeriesImage, SERIES_IMAGE_ACCEPT, SERIES_IMAGE_MAX_BYTES } from "#/lib/series-image"
import { EmptyPage } from "./-components/empty-page"
import { deleteSeriesImage, listSeries, uploadSeriesImage } from "./-components/series.fn"
import { SeriesImage } from "./-components/series-image"
import { seriesOptions } from "./-components/series.queries"

export const Route = createFileRoute("/serving/series")({
  loader: ({ context }) => context.queryClient.query(seriesOptions),
  component: SeriesPage,
})

type Series = Awaited<ReturnType<typeof listSeries>>["series"][number]

function SeriesPage() {
  const { data, isError } = useQuery(seriesOptions)

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <AppBreadcrumb parent={{ label: "Serving", to: "/serving" }} current="Sermon series" />
      <h1 className="font-display text-2xl font-bold">Sermon series</h1>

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
        <ul className="flex flex-col divide-y rounded-md border">
          {data.series.map((series) => (
            <SeriesRow key={series.id} series={series} canManage={data.canManage} />
          ))}
        </ul>
      )}
    </div>
  )
}

function SeriesRow({ series, canManage }: { series: Series; canManage: boolean }) {
  const queryClient = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  // The dashboard shows the images too.
  const settled = () => queryClient.invalidateQueries({ queryKey: ["serving"] })

  const upload = useMutation({
    mutationFn: async (file: File) => {
      // Checked here for a quick answer; the server checks again.
      if (file.size > SERIES_IMAGE_MAX_BYTES) throw new Error("The image must be 5 MB or smaller.")
      const check = checkSeriesImage(file.name, new Uint8Array(await file.arrayBuffer()))
      if (!check.ok) throw new Error(check.error)
      const form = new FormData()
      form.set("seriesId", series.id)
      form.set("file", file)
      const result = await uploadSeriesImage({ data: form })
      if (!result.ok) throw new Error(result.error)
    },
    onError: (error) => toast.error(error.message || "The image could not be uploaded."),
    onSettled: settled,
  })
  const remove = useMutation({
    mutationFn: () => deleteSeriesImage({ data: { seriesId: series.id } }),
    onError: () => toast.error("The image could not be removed."),
    onSettled: settled,
  })
  const busy = upload.isPending || remove.isPending

  return (
    <li className="flex flex-wrap items-center gap-4 p-4">
      <SeriesImage url={series.imageUrl} className="h-20 w-32" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium">{series.title}</span>
        {series.description && (
          <span className="text-sm text-muted-foreground">{series.description}</span>
        )}
      </div>
      {canManage && (
        <div className="flex gap-2">
          <input
            ref={input}
            type="file"
            accept={SERIES_IMAGE_ACCEPT}
            aria-label={`Image for ${series.title}`}
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              // Cleared so that choosing the same file again is noticed.
              event.target.value = ""
              if (file) upload.mutate(file)
            }}
          />
          <Button variant="outline" disabled={busy} onClick={() => input.current?.click()}>
            <UploadIcon />
            {upload.isPending ? "Uploading…" : series.imageUrl ? "Replace" : "Upload"}
          </Button>
          {series.imageUrl && (
            <Button variant="outline" disabled={busy} onClick={() => remove.mutate()}>
              <Trash2Icon />
              Remove
            </Button>
          )}
        </div>
      )}
    </li>
  )
}
