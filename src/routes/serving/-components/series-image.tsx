import { ImageIcon } from "lucide-react"

import { cn } from "#/lib/utils"

/** A series image, cropped to fit, or a placeholder in the Serving colour when there is none. */
export function SeriesImage({
  url,
  className,
  iconClassName = "size-5",
}: {
  url: string | null
  className: string
  iconClassName?: string
}) {
  return url ? (
    <img src={url} alt="" className={cn("shrink-0 rounded-md object-cover", className)} />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-md bg-app-serving/15 text-app-serving",
        className,
      )}
    >
      <ImageIcon className={iconClassName} />
    </span>
  )
}
