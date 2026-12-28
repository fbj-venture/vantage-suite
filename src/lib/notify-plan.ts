/**
 * Who a service's Notify button emails, and about what. A line is one person in one role; it has
 * been told when an email already sent named that person, team, role and start time.
 */
import { canHaveAccount } from "./account-link"

export type Member = {
  id: string
  name: string
  email: string | null
  isChild: boolean
  isActive: boolean
  isAttendee: boolean
  /** The address of their own account, when they have one. */
  accountEmail: string | null
  banned: boolean
}

export type RosterLine = {
  personId: string
  team: string
  role: string
  /** Already accepted or declined, so there is nothing to ask. A new time clears it. */
  answered?: boolean
}
export type Told = RosterLine & { recipientId: string; startsAt: Date }

/** The household a child is told through: its primary contact first. */
export type ChildHousehold = { childId: string; primaryId: string | null; adultIds: string[] }

export type PlanInput = {
  startsAt: Date
  roster: RosterLine[]
  /** Everyone rostered, and the adults of the children's households. */
  people: Member[]
  households: ChildHousehold[]
  told: Told[]
  /** Addresses that already have an account. */
  accountEmails: string[]
  /** A person to send to once more: only the email covering them is planned. */
  again?: string
  /** Blocked out on the service's date, so not asked about it. */
  unavailable?: string[]
}

export type EmailLine = RosterLine & { name: string; why: "new" | "moved" | null }

export type PlannedEmail = {
  recipientId: string
  recipientName: string
  to: string
  /** `has` or `create` carry a link to reply; the others cannot. */
  account: "has" | "create" | "none" | "taken"
  lines: EmailLine[]
}

export type Unreachable = { name: string; reason: string }

export function planNotifications(input: PlanInput) {
  const { startsAt, told } = input
  const roster = input.roster.filter((line) => !input.unavailable?.includes(line.personId))
  const byId = new Map(input.people.map((person) => [person.id, person]))
  const addressOf = (person: Member) => person.accountEmail ?? person.email

  /** Who hears about this person. */
  function recipientOf(person: Member): Member | string {
    if (!person.isChild) return addressOf(person) ? person : "No email address"
    const home = input.households.find((h) => h.childId === person.id)
    const adults = [home?.primaryId, ...(home?.adultIds ?? [])]
      .map((id) => (id ? byId.get(id) : undefined))
      .filter((adult) => adult !== undefined && !adult.isChild && adult.isActive)
    const adult = adults.find((a) => addressOf(a!))
    return adult ?? "No adult in their household has an email address"
  }

  const why = (line: RosterLine): EmailLine["why"] => {
    if (line.answered) return null
    const same = told.filter(
      (t) => t.personId === line.personId && t.team === line.team && t.role === line.role,
    )
    if (same.some((t) => t.startsAt.getTime() === startsAt.getTime())) return null
    return same.length ? "moved" : "new"
  }

  const emails = new Map<string, PlannedEmail>()
  const unreachable = new Map<string, Unreachable>()
  const taken = new Set(input.accountEmails.map((email) => email.toLowerCase()))

  for (const line of roster) {
    const person = byId.get(line.personId)
    if (!person) continue
    const recipient = recipientOf(person)
    if (typeof recipient === "string") {
      if (why(line)) unreachable.set(person.id, { name: person.name, reason: recipient })
      continue
    }
    const email = emails.get(recipient.id) ?? {
      recipientId: recipient.id,
      recipientName: recipient.name,
      to: addressOf(recipient)!,
      account: "none",
      lines: [],
    }
    email.lines.push({ ...line, name: person.name, why: why(line) })
    emails.set(recipient.id, email)
  }

  const due = [...emails.values()].filter((email) =>
    email.lines.some((line) => (input.again ? line.personId === input.again : line.why)),
  )
  for (const email of due) {
    const recipient = byId.get(email.recipientId)!
    if (recipient.accountEmail) email.account = recipient.banned ? "none" : "has"
    else if (!canHaveAccount(recipient)) email.account = "none"
    else if (taken.has(email.to.toLowerCase())) email.account = "taken"
    else {
      email.account = "create"
      taken.add(email.to.toLowerCase())
    }
  }
  return { emails: due, unreachable: [...unreachable.values()] }
}

/** The emails to send when the editor has picked who gets one. */
export const chosenEmails = <T extends { recipientId: string }>(emails: T[], only?: string[]) =>
  only ? emails.filter((email) => only.includes(email.recipientId)) : emails
