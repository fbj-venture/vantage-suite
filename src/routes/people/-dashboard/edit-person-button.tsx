import { Link } from "@tanstack/react-router"
import { PencilIcon } from "lucide-react"

import type { CameFrom } from "#/lib/came-from"
import { Button } from "#/components/ui/button"

/**
 * The edit icon for a person, for people who may edit people (see `useCanEditPeople`; the caller
 * decides whether to show it). It is a link, so it can be opened in a new tab. It opens the person's
 * edit page. `onSelect` is told when it is clicked.
 */
export function EditPersonButton({
  personId,
  name,
  onSelect,
  cameFrom = { from: "dashboard" },
}: {
  personId: string
  name: string
  onSelect?: (personId: string) => void
  /** Where the person's page should lead back to. */
  cameFrom?: CameFrom
}) {
  return (
    <Button variant="ghost" size="icon" asChild>
      <Link
        to="/people/$personId/edit"
        params={{ personId }}
        search={cameFrom}
        aria-label={`Edit ${name}`}
        title="Edit"
        onClick={() => onSelect?.(personId)}
      >
        <PencilIcon />
      </Link>
    </Button>
  )
}
