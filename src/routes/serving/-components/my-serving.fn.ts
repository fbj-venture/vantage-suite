import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import * as v from "valibot"

import { db } from "#/db"
import { auth } from "#/lib/auth"
import { DECLINE_REASON_MAX } from "#/lib/reply-rules"
import { upcomingWindow } from "#/lib/service-schedule"
import { actorName } from "#/server/actor-name"
import { answerRole, myServing, setHouseholdAnswers } from "#/server/my-serving.query"
import { requireServingViewer } from "#/server/require-serving-viewer"

async function signedIn() {
  const session = await auth.api.getSession({ headers: getRequestHeaders() })
  if (!session) throw new Error("Not signed in")
  return session
}

export const getMyServing = createServerFn({ method: "GET" })
  .middleware([requireServingViewer])
  .handler(async () => {
    const session = await signedIn()
    return myServing(db, session.user.id, upcomingWindow(new Date()).from)
  })

export const answerServing = createServerFn({ method: "POST" })
  .middleware([requireServingViewer])
  .validator(
    v.object({
      assignmentId: v.pipe(v.string(), v.uuid()),
      reply: v.picklist(["accepted", "declined"]),
      reason: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(DECLINE_REASON_MAX))),
    }),
  )
  .handler(async ({ data }) => {
    const session = await signedIn()
    return answerRole(
      db,
      session.user.id,
      data.assignmentId,
      data.reply,
      await actorName(session),
      upcomingWindow(new Date()).from,
      data.reason,
    )
  })

export const setMyHouseholdAnswers = createServerFn({ method: "POST" })
  .middleware([requireServingViewer])
  .validator(v.object({ on: v.boolean() }))
  .handler(async ({ data }) => {
    const session = await signedIn()
    return setHouseholdAnswers(db, session.user.id, data.on, await actorName(session))
  })
