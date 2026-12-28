import { db } from "#/db"
import { deleteBlockout, saveBlockout, type BlockoutInput } from "./blockout.query"
import { answersFor } from "./my-serving.query"

/* What a user may do with their own and their children's blockouts, and nobody else's. */

async function assertOwn(userId: string, personId: string) {
  const who = await answersFor(db, userId)
  if (!who?.ids.includes(personId)) throw new Error("Not authorised")
}

export async function saveOwnBlockout(userId: string, input: BlockoutInput, by: string) {
  await assertOwn(userId, input.personId)
  return db.transaction((tx) => saveBlockout(tx, input, by))
}

export async function deleteOwnBlockout(userId: string, id: string, personId: string) {
  await assertOwn(userId, personId)
  return db.transaction((tx) => deleteBlockout(tx, id, personId))
}
