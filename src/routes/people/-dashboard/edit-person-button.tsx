import { Link } from "@tanstack/react-router"
import { PencilIcon } from "lucide-react"

import { Button } from "#/components/ui/button"

/**
 * The edit icon for a person, for people who may edit people (see `useCanEditPeople`; the caller
 * decides whether to show it). It is a link, so it can be opened in a new tab. It opens the person's
 * page with the edit dialog already open.
 */
export function EditPersonButton({ personId, name }: { personId: string; name: string }) {
  return (
    <Button variant="ghost" size="icon" asChild>
      <Link
        to="/people/$personId"
        params={{ personId }}
        search={{ edit: true }}
        aria-label={`Edit ${name}`}
        title="Edit"
      >
        <PencilIcon />
      </Link>
    </Button>
  )
}
