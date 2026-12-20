import { Link } from "@tanstack/react-router"
import { PencilIcon } from "lucide-react"

import { Button } from "#/components/ui/button"

/**
 * The edit icon for a person, for people who may edit people (see `useCanEditPeople`; the caller
 * decides whether to show it). It is a link, so it can be opened in a new tab. It goes to the
 * person's page for now; the edit page is issue #35, and this is the one place to point it there.
 */
export function EditPersonButton({ personId, name }: { personId: string; name: string }) {
  return (
    <Button variant="ghost" size="icon" asChild>
      <Link to="/people/$personId" params={{ personId }} aria-label={`Edit ${name}`} title="Edit">
        <PencilIcon />
      </Link>
    </Button>
  )
}
