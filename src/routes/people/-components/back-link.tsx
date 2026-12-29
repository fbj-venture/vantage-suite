import { Link } from "@tanstack/react-router"
import { ArrowLeftIcon } from "lucide-react"

import { backTo, type CameFrom } from "#/lib/came-from"

/** The way back to wherever the user was before opening a person. */
export function BackLink({ cameFrom }: { cameFrom: CameFrom }) {
  const { label, ...back } = backTo(cameFrom)
  return (
    <Link {...back} className="inline-flex items-center gap-1 self-start text-sm">
      <ArrowLeftIcon className="size-4" />
      {label}
    </Link>
  )
}
