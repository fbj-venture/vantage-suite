import { Link } from "@tanstack/react-router"
import { PencilIcon } from "lucide-react"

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
}: {
  personId: string
  name: string
  onSelect?: (personId: string) => void
}) {
  return (
    <Button variant="ghost" size="icon" asChild>
      <Link
        to="/people/$personId/edit"
        params={{ personId }}
        aria-label={`Edit ${name}`}
        title="Edit"
        onClick={() => onSelect?.(personId)}
      >
        <PencilIcon />
      </Link>
    </Button>
  )
}
