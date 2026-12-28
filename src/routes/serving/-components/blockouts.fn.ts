import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { inArray } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { person } from "#/db/schema"
import { auth } from "#/lib/auth"
import { BLOCKOUT_REASON_MAX } from "#/lib/blockout-rules"
import { shortName } from "#/lib/person-format"
import { searchTerms } from "#/lib/search-text"
import { actorName } from "#/server/actor-name"
import { deleteBlockout, listBlockouts, saveBlockout } from "#/server/blockout.query"
import { answersFor } from "#/server/my-serving.query"
import { deleteOwnBlockout, saveOwnBlockout } from "#/server/own-blockouts"
import { requireScheduler } from "#/server/require-scheduler"
import { requireServingViewer } from "#/server/require-serving-viewer"
import { searchPeopleQuery } from "#/server/templates.query"

const Id = v.pipe(v.string(), v.uuid())
const Day = v.pipe(v.string(), v.isoDate())
const Blockout = v.object({
  id: v.optional(Id),
  personId: Id,
  from: Day,
  to: Day,
  reason: v.pipe(
    v.string(),
    v.trim(),
    v.maxLength(BLOCKOUT_REASON_MAX),
    v.transform((text) => text || null),
  ),
})
const Which = v.object({ id: Id, personId: Id })

/** The signed-in user, and whose dates are theirs to manage: their own and their children's. */
async function mine() {
  const session = await auth.api.getSession({ headers: getRequestHeaders() })
  if (!session) throw new Error("Not signed in")
  return { session, who: await answersFor(db, session.user.id) }
}

/** The blockouts of the user and their children. `linked` is false with no person. */
export const getMyBlockouts = createServerFn({ method: "GET" })
  .middleware([requireServingViewer])
  .handler(async () => {
    const { who } = await mine()
    if (!who) return { linked: false, people: [] }
    const names = await db
      .select({
        id: person.id,
        firstName: person.firstName,
        nickname: person.nickname,
        lastName: person.lastName,
      })
      .from(person)
      .where(inArray(person.id, who.ids))
    const rows = await listBlockouts(db, who.ids, new Date())
    return {
      linked: true,
      // Themselves first.
      people: who.ids.flatMap((id) => {
        const found = names.find((row) => row.id === id)
        if (!found) return []
        return {
          personId: id,
          name: shortName(found),
          blockouts: rows.filter((row) => row.personId === id),
        }
      }),
    }
  })

export const saveMyBlockout = createServerFn({ method: "POST" })
  .middleware([requireServingViewer])
  .validator(Blockout)
  .handler(async ({ data }) => {
    const { session } = await mine()
    return saveOwnBlockout(session.user.id, data, await actorName(session))
  })

export const deleteMyBlockout = createServerFn({ method: "POST" })
  .middleware([requireServingViewer])
  .validator(Which)
  .handler(async ({ data }) => {
    const { session } = await mine()
    return deleteOwnBlockout(session.user.id, data.id, data.personId)
  })

/** Active people by name, to choose whose dates to manage. */
export const searchBlockoutPeople = createServerFn({ method: "GET" })
  .middleware([requireScheduler])
  .validator(v.object({ text: v.pipe(v.string(), v.maxLength(200)) }))
  .handler(async ({ data }) => {
    const terms = searchTerms(data.text)
    if (terms.length === 0) return []
    const rows = await searchPeopleQuery(db, terms)
    return rows.map(({ id, isChild, ...name }) => ({
      personId: id,
      isChild,
      name: shortName(name),
    }))
  })

export const getPersonBlockouts = createServerFn({ method: "GET" })
  .middleware([requireScheduler])
  .validator(v.object({ personId: Id }))
  .handler(({ data }) => listBlockouts(db, [data.personId], new Date()))

export const savePersonBlockout = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(Blockout)
  .handler(({ data, context }) => db.transaction((tx) => saveBlockout(tx, data, context.name)))

export const deletePersonBlockout = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(Which)
  .handler(({ data }) => db.transaction((tx) => deleteBlockout(tx, data.id, data.personId)))
