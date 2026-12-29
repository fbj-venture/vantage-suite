import { UserIcon } from "lucide-react"

import { cn } from "#/lib/utils"

/** A person's face in a list, or the person icon when they have no photo. */
export function PersonThumbnail({
  thumbnail,
  className,
}: {
  thumbnail: string | null
  className?: string
}) {
  // Empty alt: the name is always beside it.
  return thumbnail ? (
    <img src={thumbnail} alt="" className={cn("size-8 shrink-0 rounded-full", className)} />
  ) : (
    <span className={cn("flex size-8 shrink-0 items-center justify-center", className)}>
      <UserIcon className="size-4 text-app-people" />
    </span>
  )
}
