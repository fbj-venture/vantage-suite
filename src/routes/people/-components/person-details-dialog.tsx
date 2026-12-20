import { useQuery } from "@tanstack/react-query"
import { UserIcon } from "lucide-react"
import { useEffect, useState, type ReactNode } from "react"

import { EmailLink, MapLink, PhoneLink } from "#/components/contact-link"
import { DetailRow, ReadOnlySwitch } from "#/components/detail-row"
import { Badge } from "#/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog"
import {
  capitalise,
  formatBirthdate,
  formatDateOnly,
  fullName,
  shortName,
} from "#/lib/person-format"
import { personDetailsQuery } from "./person-details.queries"

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="font-display text-sm font-semibold">{title}</h3>
      {children}
    </section>
  )
}

const none = <p className="py-1.5 text-sm text-muted-foreground">None</p>

/**
 * The full person details dialog: everything held about the person (names, dates, flags,
 * household and its members, addresses, phone numbers and emails, who last changed the record).
 * Read-only. Choosing another member of the household shows that person's details in the same
 * dialog. Medical notes are shown only when the server sends them, which it does only to people
 * who may read them. The short version, for other apps, is `PersonDetailsDialog` in
 * `#/components/person-details-dialog`.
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
          <div className="flex flex-col gap-5">
            <Section title="Phone numbers">
              {person.phones.length === 0 ? (
                none
              ) : (
                <dl className="divide-y">
                  {person.phones.map((phone) => (
                    <DetailRow key={phone.id} label={capitalise(phone.label) ?? "Phone"}>
                      <PhoneLink number={phone.number} />
                    </DetailRow>
                  ))}
                </dl>
              )}
            </Section>

            <Section title="Email addresses">
              {person.emails.length === 0 ? (
                none
              ) : (
                <dl className="divide-y">
                  {person.emails.map((mail) => (
                    <DetailRow key={mail.id} label={capitalise(mail.label) ?? "Email"}>
                      <EmailLink address={mail.address} />
                    </DetailRow>
                  ))}
                </dl>
              )}
            </Section>

            {/* Only when there is more to a name than a first and last name. */}
            {(person.prefix || person.nickname || person.middleName) && (
              <Section title="Names">
                <dl className="divide-y">
                  <DetailRow label="Prefix">{person.prefix}</DetailRow>
                  <DetailRow label="First name">{person.firstName}</DetailRow>
                  <DetailRow label="Nickname">{person.nickname}</DetailRow>
                  <DetailRow label="Middle name">{person.middleName}</DetailRow>
                  <DetailRow label="Last name">{person.lastName}</DetailRow>
                </dl>
              </Section>
            )}

            <Section title="Personal">
              <dl className="divide-y">
                <DetailRow label="Birthdate">{formatBirthdate(person)}</DetailRow>
                <DetailRow label="Anniversary">{formatDateOnly(person.anniversary)}</DetailRow>
                <DetailRow label="Gender">{capitalise(person.gender)}</DetailRow>
                <DetailRow label="Marital status">{capitalise(person.maritalStatus)}</DetailRow>
                <DetailRow label="Child">
                  <ReadOnlySwitch label="Child" checked={person.isChild} />
                </DetailRow>
                <DetailRow label="Active">
                  <ReadOnlySwitch label="Active" checked={person.isActive} />
                </DetailRow>
                <DetailRow label="Attendee">
                  <ReadOnlySwitch label="Attendee" checked={person.isAttendee} />
                </DetailRow>
              </dl>
            </Section>

            <Section title="Household">
              {person.household ? (
                <>
                  <p className="text-sm font-medium">{person.household.name}</p>
                  <ul className="flex flex-col divide-y rounded-md border text-sm">
                    {person.household.members.map((member) => (
                      <li key={member.id}>
                        {/* The person being shown is not a button: there is nothing to switch to. */}
                        <button
                          type="button"
                          disabled={member.id === person.id}
                          onClick={() => setViewing(member.id)}
                          className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left enabled:hover:bg-accent"
                        >
                          <span className={member.id === person.id ? "font-medium" : undefined}>
                            {shortName(member)}
                            {member.id === person.household?.primaryContactId && (
                              <span className="text-muted-foreground"> · primary contact</span>
                            )}
                          </span>
                          <span className="flex gap-1">
                            {member.isChild && <Badge variant="outline">Child</Badge>}
                            {!member.isActive && <Badge variant="secondary">Inactive</Badge>}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                none
              )}
            </Section>

            <Section title="Addresses">
              {person.addresses.length === 0 ? (
                none
              ) : (
                <dl className="divide-y">
                  {person.addresses.map((place) => (
                    <DetailRow key={place.id} label={capitalise(place.label) ?? "Address"}>
                      {place.lines.map((line, index) => (
                        <div key={index}>{line}</div>
                      ))}
                      {place.lines.length > 0 && <MapLink lines={place.lines} />}
                    </DetailRow>
                  ))}
                </dl>
              )}
            </Section>

            {/* Only present for people allowed to read them: the server leaves them out of the response otherwise. */}
            {person.medicalNotes && (
              <Section title="Medical notes">
                <p className="rounded-md border bg-muted/40 p-3 text-sm whitespace-pre-wrap">
                  {person.medicalNotes}
                </p>
              </Section>
            )}

            <p className="text-xs text-muted-foreground">
              Last changed by {person.updatedBy} on {person.updatedAt.toLocaleDateString()}. Added
              by {person.createdBy} on {person.createdAt.toLocaleDateString()}.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
