import { eq } from "drizzle-orm"

import { db } from "#/db"
import { userPerson } from "#/db/schema"

/** Whether this is the person the user's own account is linked to. */
export async function isOwnPerson(userId: string, personId: string) {
  const [link] = await db
    .select({ personId: userPerson.personId })
    .from(userPerson)
    .where(eq(userPerson.userId, userId))
  return link?.personId === personId
}
