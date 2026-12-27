export const DECLINE_REASON_MAX = 200

export type Reply = "accepted" | "declined"

/** What a new answer stores. Taking back an acceptance needs a reason. */
export function replyChange(
  before: Reply | null,
  reply: Reply,
  reason?: string,
  held: string | null = null,
) {
  if (reply === "accepted") return { ok: true as const, reply, declineReason: null }
  const given = reason?.trim() || null
  if (before === "accepted" && !given) {
    return { ok: false as const, error: "Give a reason for declining." }
  }
  return { ok: true as const, reply, declineReason: given ?? (before === "declined" ? held : null) }
}
