import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRef, type ComponentProps } from "react"
import { toast } from "sonner"

import { Spinner } from "#/components/spinner"
import { prepareSeriesImage } from "#/lib/prepare-series-image"
import { SERIES_IMAGE_ACCEPT } from "#/lib/series-image"
import { cn } from "#/lib/utils"
import { uploadSeriesImage } from "./series.fn"
import { SeriesImage } from "./series-image"

type ImageProps = ComponentProps<typeof SeriesImage>

/**
 * A series image that, while blank, opens the file chooser when clicked. `onPick` gets the file as
 * chosen; `label` says what clicking does.
 */
export function SeriesImagePicker({
  label,
  onPick,
  disabled,
  url,
  className,
  iconClassName,
}: ImageProps & { label: string; onPick: (file: File) => void; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null)

  if (url) return <SeriesImage url={url} className={className} iconClassName={iconClassName} />

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={SERIES_IMAGE_ACCEPT}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Cleared so that choosing the same file again is noticed.
          event.target.value = ""
          if (file) onPick(file)
        }}
      />
      <button
        type="button"
        disabled={disabled}
        aria-label={label}
        title={label}
        onClick={() => input.current?.click()}
        className={cn(
          "flex shrink-0 cursor-pointer rounded-md outline-none hover:opacity-80 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-wait",
          className,
        )}
      >
        {disabled ? (
          <span role="status" className="flex size-full items-center justify-center">
            <Spinner />
            <span className="sr-only">Uploading</span>
          </span>
        ) : (
          <SeriesImage url={null} className="size-full" iconClassName={iconClassName} />
        )}
      </button>
    </>
  )
}

/** The picker for a saved series: the chosen picture is uploaded straight away. */
export function SeriesImageUpload({
  seriesId,
  title,
  ...image
}: ImageProps & { seriesId: string; title: string }) {
  const queryClient = useQueryClient()
  const upload = useMutation({
    mutationFn: async (chosen: File) => {
      const prepared = await prepareSeriesImage(chosen)
      if (!prepared.ok) throw new Error(prepared.error)
      const form = new FormData()
      form.set("seriesId", seriesId)
      form.set("file", prepared.file)
      const result = await uploadSeriesImage({ data: form })
      if (!result.ok) throw new Error(result.error)
    },
    onSuccess: () => toast.success("Image uploaded"),
    onError: (error) => toast.error(error.message || "The image could not be uploaded."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["serving"] }),
  })

  return (
    <SeriesImagePicker
      {...image}
      label={`Upload an image for ${title}`}
      disabled={upload.isPending}
      onPick={(file) => upload.mutate(file)}
    />
  )
}
