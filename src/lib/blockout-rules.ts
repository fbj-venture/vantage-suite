/* Blockout dates: when someone is not available to serve. Dates are "YYYY-MM-DD". */

export const BLOCKOUT_REASON_MAX = 200

/** What is wrong with a blockout's dates, or null. Both dates are included in it. */
export function blockoutError(from: string, to: string, today: string) {
  if (to < from) return "The last date cannot be before the first."
  return to < today ? "A blockout must end today or later." : null
}

/** From the blockouts that cover one date: each person in them, with why. */
export function unavailableFrom(rows: { personId: string; reason: string | null }[]) {
  const found: Record<string, string | null> = {}
  for (const { personId, reason } of rows) {
    const held = found[personId]?.split("; ") ?? []
    if (reason && !held.includes(reason)) held.push(reason)
    found[personId] = held.join("; ") || null
  }
  return found
}
