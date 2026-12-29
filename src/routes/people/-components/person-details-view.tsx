import { Link } from "@tanstack/react-router"
import type { ReactNode } from "react"

import { parseCameFrom } from "#/lib/came-from"
import { EmailLink, MapLink, PhoneLink } from "#/components/contact-link"
import { DetailRow, FIT_LABEL_LIST, ReadOnlySwitch } from "#/components/detail-row"
import { Badge } from "#/components/ui/badge"
import { formatIsoDate } from "#/lib/date-format"
import { capitalise, anniversaryWithYears, birthdateWithAge, shortName } from "#/lib/person-format"
import type { PersonDetails } from "./person-details.fn"
import { PersonSkills } from "./person-skills"
import { PersonThumbnail } from "./person-thumbnail"

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="font-display text-sm font-semibold">{title}</h3>
      {children}
    </section>
  )
}

const none = <p className="py-1.5 text-sm text-muted-foreground">None</p>

/** Marks the contact that is the person's default phone or email. */
const MainBadge = () => (
  <Badge variant="outline" className="ml-2">
    Default
  </Badge>
)

type Member = PersonDetails["households"][number]["members"][number]

/**
 * One member of the household. The person being shown is plain text (there is nothing to switch
 * to). Another member is a button that calls `onSelectPerson` when it is given (the dialog shows
 * them in place), and otherwise a link to their own page.
 */
function MemberRow({
  member,
  isCurrent,
  isPrimary,
  onSelectPerson,
}: {
  member: Member
  isCurrent: boolean
  isPrimary: boolean
  onSelectPerson?: (personId: string) => void
}) {
  const className = "flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left"
  const content = (
    <>
      <span className={`flex min-w-0 flex-1 items-center gap-2 ${isCurrent ? "font-medium" : ""}`}>
        <PersonThumbnail thumbnail={member.photoThumbnail} />
        {shortName(member)}
        {isPrimary && <span className="text-muted-foreground"> · primary contact</span>}
      </span>
      <span className="flex gap-1">
        {member.isChild && <Badge variant="outline">Child</Badge>}
        {!member.isActive && <Badge variant="secondary">Inactive</Badge>}
      </span>
    </>
  )

  if (isCurrent) return <div className={className}>{content}</div>
  if (onSelectPerson) {
    return (
      <button
        type="button"
        onClick={() => onSelectPerson(member.id)}
        className={`${className} hover:bg-accent`}
      >
        {content}
      </button>
    )
  }
  return (
    <Link
      to="/people/$personId"
      params={{ personId: member.id }}
      search={true}
      className={`${className} text-foreground no-underline hover:bg-accent`}
    >
      {content}
    </Link>
  )
}

/**
 * Everything held about one person, read-only: contact details first, then names (when there is
 * more than a first and last name), personal details, household, addresses, medical notes (only
 * when the server sent them) and who last changed the record. Shared by the person page and the
 * full details dialog. Other members of the household show as links to their pages, or, when
 * `onSelectPerson` is given, as buttons that call it.
 */
export function PersonDetailsView({
  person,
  onSelectPerson,
}: {
  person: PersonDetails
  onSelectPerson?: (personId: string) => void
}) {
  return (
    <div className="flex flex-col gap-5">
      <Section title="Phone numbers">
        {person.phones.length === 0 ? (
          none
        ) : (
          <dl className={FIT_LABEL_LIST}>
            {person.phones.map((phone) => (
              <DetailRow key={phone.id} fitLabel label={capitalise(phone.label) ?? "Phone"}>
                <PhoneLink number={phone.number} />
                {phone.number === person.phone && <MainBadge />}
              </DetailRow>
            ))}
          </dl>
        )}
      </Section>

      <Section title="Email addresses">
        {person.emails.length === 0 ? (
          none
        ) : (
          <dl className={FIT_LABEL_LIST}>
            {person.emails.map((mail) => (
              <DetailRow key={mail.id} fitLabel label={capitalise(mail.label) ?? "Email"}>
                <EmailLink address={mail.address} />
                {mail.address === person.email && <MainBadge />}
              </DetailRow>
            ))}
          </dl>
        )}
      </Section>

      {/* Only when there is more to a name than a first and last name. */}
      {(person.prefix || person.nickname || person.middleName) && (
        <Section title="Names">
          <dl className={FIT_LABEL_LIST}>
            <DetailRow fitLabel label="Prefix">
              {person.prefix}
            </DetailRow>
            <DetailRow fitLabel label="First name">
              {person.firstName}
            </DetailRow>
            <DetailRow fitLabel label="Nickname">
              {person.nickname}
            </DetailRow>
            <DetailRow fitLabel label="Middle name">
              {person.middleName}
            </DetailRow>
            <DetailRow fitLabel label="Last name">
              {person.lastName}
            </DetailRow>
          </dl>
        </Section>
      )}

      <Section title="Personal">
        <dl className={FIT_LABEL_LIST}>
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
          <DetailRow fitLabel label="Active">
            <ReadOnlySwitch label="Active" checked={person.isActive} />
          </DetailRow>
          <DetailRow fitLabel label="Attendee">
            <ReadOnlySwitch label="Attendee" checked={person.isAttendee} />
          </DetailRow>
        </dl>
      </Section>

      <Section title="Skills">
        <PersonSkills personId={person.id} editable="own-record" />
      </Section>

      <Section title={person.households.length > 1 ? "Households" : "Household"}>
        {person.households.length > 0
          ? person.households.map((home) => (
              <div key={home.id} className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-medium">
                  {person.canEdit ? (
                    <Link
                      to="/people/households/$householdId/edit"
                      params={{ householdId: home.id }}
                      // Back to this person, who still knows their own way back.
                      search={(current) => ({
                        from: "person",
                        person: person.id,
                        via: parseCameFrom(current),
                      })}
                    >
                      {home.name}
                    </Link>
                  ) : (
                    home.name
                  )}
                  {person.households.length > 1 && home.isMain && (
                    <Badge variant="outline">Main</Badge>
                  )}
                </p>
                <ul className="flex flex-col divide-y rounded-md border text-sm">
                  {home.members.map((member) => (
                    <li key={member.id}>
                      <MemberRow
                        member={member}
                        isCurrent={member.id === person.id}
                        isPrimary={member.id === home.primaryContactId}
                        onSelectPerson={onSelectPerson}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))
          : none}
      </Section>

      <Section title="Addresses">
        {person.addresses.length === 0 ? (
          none
        ) : (
          <dl className={FIT_LABEL_LIST}>
            {person.addresses.map((place) => (
              <DetailRow key={place.id} fitLabel label={capitalise(place.label) ?? "Address"}>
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
        Last changed by {person.updatedBy} on {formatIsoDate(person.updatedAt)}. Added by{" "}
        {person.createdBy} on {formatIsoDate(person.createdAt)}.
      </p>
    </div>
  )
}
