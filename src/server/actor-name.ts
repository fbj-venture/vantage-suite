import { eq } from "drizzle-orm"

import { db } from "#/db"
import { user } from "#/db/schema"
import { auditName } from "#/lib/audit-name"

/** Who to record as making a change, from the server's session (see `auditName`). */
export async function actorName(session: {
  user: { name: string }
  session: { impersonatedBy?: string | null }
}) {
  const adminId = session.session.impersonatedBy
  if (!adminId) return session.user.name
  const [admin] = await db.select({ name: user.name }).from(user).where(eq(user.id, adminId))
  return auditName(session.user.name, admin?.name ?? "an admin")
}
