import { useQuery } from "@tanstack/react-query"
import { Link, getRouteApi } from "@tanstack/react-router"
import { ExternalLinkIcon, UserIcon } from "lucide-react"
import { useEffect, useState } from "react"

import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog"
import { fullName } from "#/lib/person-format"
import { useCanEditPeople } from "#/permissions/use-people-ability"
import { EditPersonButton } from "../-dashboard/edit-person-button"
import { personDetailsQuery } from "./person-details.queries"
import { PersonDetailsView } from "./person-details-view"

const layout = getRouteApi("/people")

/**
 * The full person details dialog: everything held about the person, as on their page (the
 * content is the shared `PersonDetailsView`). Read-only. Choosing another member of the household
 * shows that person in the same dialog; the icons at the right of the title open the person's own page and (for people who may edit
 * people) edit them; editing does nothing yet, it is issue #35.
 * Medical notes are shown only when the server sends them. The short version, for other apps, is
 * `PersonDetailsDialog` in `#/components/person-details-dialog`.
 */
export function PersonFullDetailsDialog({
  personId,
  open,
  onOpenChange,
}: {
  personId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const user = layout.useLoaderData()
  const canEdit = useCanEditPeople(user.id)

  // Whose details are showing: the person the dialog was opened for, until a household member is
  // chosen. Starts again from `personId` whenever the dialog is opened.
  const [viewing, setViewing] = useState(personId)
  useEffect(() => setViewing(personId), [personId, open])

  // Only loads while the dialog is open.
  const {
    data: person,
    isPending,
    isError,
  } = useQuery({ ...personDetailsQuery(viewing), enabled: open })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* No description line: aria-describedby={undefined} tells the dialog that is intended. */}
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[85svh] overflow-y-auto sm:max-w-xl"
      >
        <DialogHeader>
          {/* The name, with the Inactive badge beside it in the title bar. */}
          <DialogTitle className="flex items-center gap-2 pr-6">
            <UserIcon className="size-5 shrink-0" />
            {person ? fullName(person) : "Person details"}
            {person && !person.isActive && <Badge variant="secondary">Inactive</Badge>}
            {person && (
              <span className="ml-auto flex items-center">
                {canEdit && <EditPersonButton personId={person.id} name={fullName(person)} />}
                <Button variant="ghost" size="icon" asChild>
                  <Link
                    to="/people/$personId"
                    params={{ personId: person.id }}
                    aria-label="Open this person's page"
                    title="Open this person's page"
                  >
                    <ExternalLinkIcon className="size-5" />
                  </Link>
                </Button>
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        {isPending ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : isError ? (
          <p role="alert" className="text-sm text-destructive">
            The details could not be loaded.
          </p>
        ) : person === null ? (
          <p className="text-sm text-muted-foreground">This person could not be found.</p>
        ) : (
          <PersonDetailsView person={person} onSelectPerson={setViewing} />
        )}
      </DialogContent>
    </Dialog>
  )
}
