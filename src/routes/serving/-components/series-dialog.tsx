import { useQueryClient } from "@tanstack/react-query"
import { Trash2Icon, UploadIcon } from "lucide-react"
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { toast } from "sonner"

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
import { Textarea } from "#/components/ui/textarea"
import { prepareSeriesImage } from "#/lib/prepare-series-image"
import {
  SERIES_IMAGE_ACCEPT,
  SERIES_IMAGE_MIN_HEIGHT,
  SERIES_IMAGE_MIN_WIDTH,
} from "#/lib/series-image"
import { SERIES_TEXT_MAX, SERIES_TITLE_MAX } from "#/lib/series-rules"
import { deleteSeriesImage, saveSeries, uploadSeriesImage } from "./series.fn"
import { SeriesImagePicker } from "./series-image-picker"

/** A text field of a submitted form. */
const field = (form: FormData, key: string) => {
  const value = form.get(key)
  return typeof value === "string" ? value : ""
}

type Existing = {
  id: string
  title: string
  description: string | null
  imageUrl: string | null
}

/** A button that opens the form for a new series, or for `series` when one is given. */
export function SeriesDialog({
  series,
  trigger,
  onSaved,
}: {
  series?: Existing
  trigger: ReactNode
  /** Called with the series' id once it is saved. */
  onSaved?: (id: string) => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{series ? "Edit series" : "New series"}</DialogTitle>
        </DialogHeader>
        {/* Mounted with the dialog, so it starts afresh each time. */}
        <SeriesForm
          series={series}
          onSaved={(id) => {
            setOpen(false)
            onSaved?.(id)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

function SeriesForm({ series, onSaved }: { series?: Existing; onSaved: (id: string) => void }) {
  const queryClient = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  // Kept once created, so that saving again after a failed upload does not make a second one.
  const [id, setId] = useState(series?.id)
  const [file, setFile] = useState<File>()
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)

  // A temporary link to the chosen file, so it can be seen before it is uploaded.
  const [chosenUrl, setChosenUrl] = useState<string>()
  useEffect(() => {
    if (!file) return setChosenUrl(undefined)
    const url = URL.createObjectURL(file)
    setChosenUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  async function choose(chosen: File) {
    setError(undefined)
    // Cropped and shrunk here if need be, so the preview shows what will be saved.
    const prepared = await prepareSeriesImage(chosen)
    if (!prepared.ok) return setError(prepared.error)
    setFile(prepared.file)
    setRemoving(false)
  }

  // Everything in Serving that may show this series: the list and the services, dashboard included.
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["serving"] })

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // This dialog can be opened from inside another form, which must not be submitted too.
    event.stopPropagation()
    const form = new FormData(event.currentTarget)
    setSaving(true)
    setError(undefined)
    try {
      const saved = await saveSeries({
        data: {
          id,
          title: field(form, "title"),
          description: field(form, "description"),
        },
      })
      if (!saved.ok) throw new Error(saved.error)
      setId(saved.id)
      if (file) {
        const upload = new FormData()
        upload.set("seriesId", saved.id)
        upload.set("file", file)
        const result = await uploadSeriesImage({ data: upload })
        if (!result.ok) throw new Error(result.error)
      } else if (removing) {
        await deleteSeriesImage({ data: { seriesId: saved.id } })
      }
      // Before closing, so that the list never shows the series as it was.
      await refresh()
      toast.success("Series saved")
      onSaved(saved.id)
    } catch (cause) {
      // Part of it may have been saved, such as the title when the image failed.
      await refresh()
      setError(cause instanceof Error ? cause.message : "That could not be saved.")
    } finally {
      setSaving(false)
    }
  }

  const hasImage = file !== undefined || (!removing && !!series?.imageUrl)
  const preview = file ? chosenUrl : removing ? null : series?.imageUrl

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="series-title">Title</Label>
        <Input
          id="series-title"
          name="title"
          defaultValue={series?.title}
          maxLength={SERIES_TITLE_MAX}
          required
          pattern=".*\S.*"
          autoComplete="off"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="series-description">Description (optional)</Label>
        <Textarea
          id="series-description"
          name="description"
          defaultValue={series?.description ?? ""}
          maxLength={SERIES_TEXT_MAX}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="series-image">Image (optional)</Label>
        <input
          ref={input}
          id="series-image"
          type="file"
          accept={SERIES_IMAGE_ACCEPT}
          className="hidden"
          onChange={(event) => {
            const chosen = event.target.files?.[0]
            // Cleared so that choosing the same file again is noticed.
            event.target.value = ""
            if (chosen) void choose(chosen)
          }}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <SeriesImagePicker
          url={preview ?? null}
          label="Choose an image"
          onPick={(chosen) => void choose(chosen)}
          className="aspect-video w-full"
          iconClassName="size-8"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => input.current?.click()}
          >
            <UploadIcon />
            {hasImage ? "Replace" : "Upload"}
          </Button>
          {hasImage && (
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => {
                setFile(undefined)
                setRemoving(true)
              }}
            >
              <Trash2Icon />
              Remove
            </Button>
          )}
          <span className="text-sm break-all text-muted-foreground">{file?.name}</span>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Best at 1920 × 1080. Other shapes are cropped to 16:9 about the middle, and pictures smaller
        than {SERIES_IMAGE_MIN_WIDTH} × {SERIES_IMAGE_MIN_HEIGHT} are enlarged, which softens them.
      </p>
      <DialogFooter>
        <Button type="submit" disabled={saving}>
          {saving && <Spinner />}
          {saving ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </form>
  )
}
