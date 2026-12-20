import { useQuery } from "@tanstack/react-query"
import { UserIcon } from "lucide-react"

import { EmailLink, PhoneLink } from "#/components/contact-link"
import { DetailRow, FIT_LABEL_LIST, ReadOnlySwitch } from "#/components/detail-row"
import { Badge } from "#/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog"
import { capitalise, anniversaryWithYears, birthdateWithAge, fullName } from "#/lib/person-format"
import { personSummaryQuery } from "#/server/person.queries"

/**
 * The short person details dialog: what is held in the person table (names, birthdate,
 * anniversary, marital status, flags and their default phone and email). Nothing from other
 * tables and no medical notes, so any app can use it. The full version, with contact details and
 * household, lives in the People app. Needs the viewer action in People, enforced by the server.
 */
export function PersonDetailsDialog({
  personId,
  open,
  onOpenChange,
}: {
  personId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  // Only loads while the dialog is open.
  const {
    data: person,
    isPending,
    isError,
  } = useQuery({ ...personSummaryQuery(personId), enabled: open })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* No description line: aria-describedby={undefined} tells the dialog that is intended. */}
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          {/* The name, with the Inactive badge beside it in the title bar. */}
          <DialogTitle className="flex items-center gap-2 pr-6">
            <UserIcon className="size-5 shrink-0" />
            {person ? fullName(person) : "Person details"}
            {person && !person.isActive && <Badge variant="secondary">Inactive</Badge>}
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
          <dl className={FIT_LABEL_LIST}>
            <DetailRow fitLabel label="Phone">
              {person.phone && <PhoneLink number={person.phone} />}
            </DetailRow>
            <DetailRow fitLabel label="Email">
              {person.email && <EmailLink address={person.email} />}
            </DetailRow>
            <DetailRow fitLabel label="Birthdate">
              {birthdateWithAge(person)}
            </DetailRow>
            <DetailRow fitLabel label="Anniversary">
              {anniversaryWithYears(person.anniversary)}
            </DetailRow>
            <DetailRow fitLabel label="Gender">
              {capitalise(person.gender)}
            </DetailRow>
            <DetailRow fitLabel label="Marital status">
              {capitalise(person.maritalStatus)}
            </DetailRow>
            <DetailRow fitLabel label="Child">
              <ReadOnlySwitch label="Child" checked={person.isChild} />
            </DetailRow>
            <DetailRow fitLabel label="Attendee">
              <ReadOnlySwitch label="Attendee" checked={person.isAttendee} />
            </DetailRow>
          </dl>
        )}
      </DialogContent>
    </Dialog>
  )
}
