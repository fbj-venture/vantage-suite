import { LoaderCircleIcon } from "lucide-react"

import { cn } from "#/lib/utils"

/** Turns while something is being saved. Say what in text beside it, or for screen readers. */
export function Spinner({ className }: { className?: string }) {
  return <LoaderCircleIcon aria-hidden="true" className={cn("animate-spin", className)} />
}

/** Marks something shown that is not yet saved. */
export function SavingMark() {
  return (
    <span role="status" className="inline-flex shrink-0">
      <Spinner className="size-3.5" />
      <span className="sr-only">Saving</span>
    </span>
  )
}
