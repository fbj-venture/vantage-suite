import { createServerFn } from "@tanstack/react-start"
import * as v from "valibot"

import { db } from "#/db"
import { LINEUP_MAX } from "#/lib/lineup"
import { TEMPLATE_NAME_MAX, TEMPLATE_TEXT_MAX, tidyName } from "#/lib/template-rules"
import { addAcross, lineupServicesQuery } from "#/server/lineup.query"
import { requireScheduler } from "#/server/require-scheduler"

const Id = v.pipe(v.string(), v.uuid())
const Name = v.pipe(
  v.string(),
  v.transform(tidyName),
  v.minLength(1, "A name is needed"),
  v.maxLength(TEMPLATE_NAME_MAX),
)
const Where = {
  serviceIds: v.pipe(v.array(Id), v.minLength(1), v.maxLength(LINEUP_MAX)),
  team: Name,
  role: v.optional(Name),
}

/** Every service, to choose the lineup's columns from. */
export const listLineupServices = createServerFn({ method: "GET" })
  .middleware([requireScheduler])
  .handler(() => lineupServicesQuery(db))

/** Adds a team, or a role in one, to each of these services that lacks it. */
export const addToLineup = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(
    v.object({
      ...Where,
      description: v.pipe(
        v.string(),
        v.trim(),
        v.maxLength(TEMPLATE_TEXT_MAX),
        v.transform((text) => text || null),
      ),
    }),
  )
  .handler(({ data: { serviceIds, description, ...part }, context }) =>
    db.transaction((tx) => addAcross(tx, serviceIds, part, description, context.name)),
  )
