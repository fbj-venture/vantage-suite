import { shortName } from "./person-format"

/** The person flags that decide whether they may have, and keep, an account. */
export type MembershipFlags = { isActive: boolean; isAttendee: boolean }

/** Who Select person offers: active adult attendees. */
export const canHaveAccount = (person: MembershipFlags & { isChild: boolean }) =>
  person.isActive && person.isAttendee && !person.isChild

/**
 * Why an existing account may not be linked to a person, or null when it may. An account using the
 * person's email counts against them only when it is a different account.
 */
export function linkRefusal(
  person: MembershipFlags & {
    isChild: boolean
    linkedUserId: string | null
    emailUserId: string | null
  },
  userId: string,
) {
  if (!canHaveAccount(person)) return "That person cannot be given an account."
  if (person.linkedUserId) return "That person already has an account."
  if (person.emailUserId && person.emailUserId !== userId) {
    return "That person's email belongs to a different account."
  }
  return null
}

/**
 * Why a linked account must be banned after a person changes, or null when it must not. Only the
 * change from active and attendee counts, so later saves do not undo an admin's reactivation.
 */
export function banReasonForChange(before: MembershipFlags, after: MembershipFlags) {
  if (!before.isActive || !before.isAttendee) return null
  if (!after.isActive) return "Marked inactive in People"
  if (!after.isAttendee) return "No longer an attendee in People"
  return null
}

export type BanDecision = "ban" | "already-banned" | "own-account" | "last-admin"

/**
 * What to do with the linked account. `actingUserId` is null for the import script.
 * `activeAdmins` counts the admins who are not banned, this one included.
 */
export function banDecision(
  account: { id: string; role: string | null; banned: boolean | null },
  actingUserId: string | null,
  activeAdmins: number,
): BanDecision {
  if (account.banned) return "already-banned"
  if (account.id === actingUserId) return "own-account"
  if (account.role === "admin" && activeAdmins <= 1) return "last-admin"
  return "ban"
}

/** The account form's starting name and email for a chosen person. */
export function prefillFromPerson(person: {
  firstName: string | null
  nickname: string | null
  lastName: string | null
  email: string | null
}) {
  const hasName = person.firstName || person.nickname || person.lastName
  return { name: hasName ? shortName(person) : "", email: person.email ?? "" }
}
