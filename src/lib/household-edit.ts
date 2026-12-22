import * as v from "valibot"

// The rules for changing which households a person belongs to. They are plain functions so they
// can be tested without a database: the server reads a person's memberships, runs one of these to
// get the memberships they should have, and saves the difference.
//
// A person has any number of households and exactly one of them is their "main" one (none when they
// have no households). Memberships are only ever the current ones.

export type Membership = { householdId: string; isMain: boolean }

/** Makes the list valid: at most one main, and the first household is main when none is. */
export function normaliseMain(memberships: readonly Membership[]): Membership[] {
  if (memberships.length === 0) return []
  const mainId = (memberships.find((m) => m.isMain) ?? memberships[0]!).householdId
  return memberships.map((m) => ({ householdId: m.householdId, isMain: m.householdId === mainId }))
}

/** Adds a household. Someone already in it is unchanged; their first household becomes their main one. */
export function joinHousehold(memberships: readonly Membership[], householdId: string) {
  if (memberships.some((m) => m.householdId === householdId)) return normaliseMain(memberships)
  return normaliseMain([...memberships, { householdId, isMain: memberships.length === 0 }])
}

/** Takes a household away. If it was their main one, another becomes main (or none, with no households left). */
export function leaveHousehold(memberships: readonly Membership[], householdId: string) {
  return normaliseMain(memberships.filter((m) => m.householdId !== householdId))
}

/**
 * Moves from one household to another: the new one takes the old one's place, including being the
 * main household when the old one was. A person who was not in the old household simply joins the
 * new one, and one already in the new one just leaves the old one.
 */
export function moveMembership(
  memberships: readonly Membership[],
  fromId: string | null,
  toId: string,
) {
  const from = fromId ? memberships.find((m) => m.householdId === fromId) : undefined
  if (!from) return joinHousehold(memberships, toId)
  if (memberships.some((m) => m.householdId === toId)) return leaveHousehold(memberships, fromId!)
  return normaliseMain(
    memberships.map((m) =>
      m.householdId === fromId ? { householdId: toId, isMain: m.isMain } : m,
    ),
  )
}

/** Chooses which household is main. It must be one the person belongs to. */
export function setMainHousehold(memberships: readonly Membership[], householdId: string) {
  if (!memberships.some((m) => m.householdId === householdId)) {
    throw new Error("The main household must be one the person belongs to")
  }
  return memberships.map((m) => ({
    householdId: m.householdId,
    isMain: m.householdId === householdId,
  }))
}

/** What saving needs to do to turn the stored memberships into the wanted ones. */
export function diffMemberships(stored: readonly Membership[], wanted: readonly Membership[]) {
  const had = new Map(stored.map((m) => [m.householdId, m]))
  const want = new Map(wanted.map((m) => [m.householdId, m]))
  return {
    add: wanted.filter((m) => !had.has(m.householdId)),
    remove: stored.filter((m) => !want.has(m.householdId)).map((m) => m.householdId),
    changeMain: wanted.filter(
      (m) => had.has(m.householdId) && had.get(m.householdId)!.isMain !== m.isMain,
    ),
  }
}

// ---------------------------------------------------------------------------
// What the client may ask for (validated again on the server)
// ---------------------------------------------------------------------------

const Id = v.pipe(v.string(), v.uuid())
export const HOUSEHOLD_NAME_MAX = 100
/** The most people one move can bring along with the person being moved. */
export const MOVE_ALONG_MAX = 20

export const HouseholdNameSchema = v.pipe(
  v.string(),
  v.trim(),
  v.nonEmpty("Enter a name for the household"),
  v.maxLength(HOUSEHOLD_NAME_MAX, `At most ${HOUSEHOLD_NAME_MAX} characters`),
)

/**
 * Moving a person (and, optionally, others from the same household, such as their children) out of
 * `fromHouseholdId` and into an existing household or a new one. `fromHouseholdId` is null when
 * the person is not in a household yet.
 */
export const MoveHouseholdSchema = v.object({
  personId: Id,
  fromHouseholdId: v.nullable(Id),
  destination: v.union([v.object({ householdId: Id }), v.object({ newName: HouseholdNameSchema })]),
  alsoMoveIds: v.pipe(v.array(Id), v.maxLength(MOVE_ALONG_MAX)),
})
export type MoveHouseholdInput = v.InferInput<typeof MoveHouseholdSchema>
