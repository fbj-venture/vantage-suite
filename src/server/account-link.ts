import { and, eq, isNull, ne, or } from "drizzle-orm"

import { session, user, userPerson } from "#/db/schema"
import { banDecision, type BanDecision } from "#/lib/account-link"
import type { Tx } from "./transaction"

/**
 * Bans the account linked to a person, if there is one, inside the transaction that changes the
 * person. It writes the ban itself (what Better Auth's banUser does) because the People editor
 * or import script doing this is not an admin. Null when the person has no account.
 */
export async function banLinkedAccount(
  tx: Tx,
  personId: string,
  reason: string,
  actingUserId: string | null,
): Promise<BanDecision | null> {
  const [account] = await tx
    .select({ id: user.id, role: user.role, banned: user.banned })
    .from(userPerson)
    .innerJoin(user, eq(user.id, userPerson.userId))
    .where(eq(userPerson.personId, personId))
  if (!account) return null

  // Locked, so two changes at once cannot each leave the other admin as "the last one".
  const admins =
    account.role === "admin"
      ? await tx
          .select({ id: user.id })
          .from(user)
          .where(and(eq(user.role, "admin"), or(isNull(user.banned), ne(user.banned, true))))
          .for("update")
      : []

  const decision = banDecision(account, actingUserId, admins.length)
  if (decision !== "ban") return decision

  await tx
    .update(user)
    .set({ banned: true, banReason: reason, banExpires: null })
    .where(eq(user.id, account.id))
  // Signed out at once, including any session where they are impersonating someone.
  await tx
    .delete(session)
    .where(or(eq(session.userId, account.id), eq(session.impersonatedBy, account.id)))
  return decision
}
